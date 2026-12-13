"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import type { ConnectedDevice, ConnectedDeviceType, DeviceMonitorState } from "../types";

interface BrowserDevice {
  productName?: string;
  manufacturerName?: string;
  vendorId?: number;
  productId?: number;
  getInfo?: () => { usbVendorId?: number; usbProductId?: number };
}

interface BrowserDeviceApi extends EventTarget {
  getDevices?: () => Promise<BrowserDevice[]>;
  getPorts?: () => Promise<BrowserDevice[]>;
}

interface BrowserDeviceNavigator extends Navigator {
  hid?: BrowserDeviceApi;
  usb?: BrowserDeviceApi;
  serial?: BrowserDeviceApi;
}

export type DeviceMonitorError = "unsupported" | "scanFailed";

const DEVICE_APIS = ["usb", "hid", "serial"] as const;

export function useDeviceMonitor() {
  const [devices, setDevices] = useState<ConnectedDevice[]>([]);
  const [supportedAPIs, setSupportedAPIs] = useState<ConnectedDeviceType[]>([]);
  const [isMonitoring, setIsMonitoring] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [error, setError] = useState<DeviceMonitorError | null>(null);
  const scanId = useRef(0);

  useEffect(() => {
    const apis = navigator as BrowserDeviceNavigator;
    setSupportedAPIs(DEVICE_APIS.filter((name) => Boolean(apis[name])));
  }, []);

  /** Reads only devices this origin was previously allowed to access. */
  const scanAuthorizedDevices = useCallback(async () => {
    const requestId = ++scanId.current;
    const apis = typeof navigator === "undefined" ? null : (navigator as BrowserDeviceNavigator);
    const sources: Array<{
      type: "usb" | "hid" | "serial";
      list: () => Promise<BrowserDevice[]>;
    }> = [];
    const usb = apis?.usb;
    const usbGetDevices = usb?.getDevices;
    if (usb && usbGetDevices) {
      sources.push({ type: "usb", list: () => usbGetDevices.call(usb) });
    }
    const hid = apis?.hid;
    const hidGetDevices = hid?.getDevices;
    if (hid && hidGetDevices) {
      sources.push({ type: "hid", list: () => hidGetDevices.call(hid) });
    }
    const serial = apis?.serial;
    const serialGetPorts = serial?.getPorts;
    if (serial && serialGetPorts) {
      sources.push({ type: "serial", list: () => serialGetPorts.call(serial) });
    }

    if (sources.length === 0) {
      setDevices([]);
      setIsScanning(false);
      setError("unsupported");
      return false;
    }

    setIsScanning(true);
    setError(null);
    const scannedAt = Date.now();
    let failed = false;
    const results = await Promise.all(
      sources.map(async ({ type, list }) => {
        try {
          return { type, devices: await list() };
        } catch {
          failed = true;
          return { type, devices: [] };
        }
      }),
    );
    if (scanId.current !== requestId) return false;

    const found: ConnectedDevice[] = [];
    for (const result of results) {
      result.devices.forEach((device, index) => {
        let info: ReturnType<NonNullable<BrowserDevice["getInfo"]>> = {};
        try {
          info = device.getInfo?.() ?? {};
        } catch {
          failed = true;
        }
        const vendorId = device.vendorId ?? info?.usbVendorId;
        const productId = device.productId ?? info?.usbProductId;
        const name = device.productName || device.manufacturerName || `${result.type} device`;
        found.push({
          id: `${result.type}-${vendorId ?? "unknown"}-${productId ?? "unknown"}-${index}`,
          name,
          type: result.type,
          connected: true,
          authorized: true,
          lastSeenAt: scannedAt,
        });
      });
    }

    setDevices(found);
    setIsScanning(false);
    setError(failed ? "scanFailed" : null);
    return !failed;
  }, []);

  const startMonitoring = useCallback(() => setIsMonitoring(true), []);
  const stopMonitoring = useCallback(() => setIsMonitoring(false), []);

  useEffect(() => {
    if (!isMonitoring) return;
    const apis = navigator as BrowserDeviceNavigator;
    const onDeviceChange = () => void scanAuthorizedDevices();
    const subscribed = [apis.usb, apis.hid, apis.serial].filter((api): api is BrowserDeviceApi =>
      Boolean(api?.addEventListener),
    );
    subscribed.forEach((api) => {
      api.addEventListener("connect", onDeviceChange);
      api.addEventListener("disconnect", onDeviceChange);
    });
    void scanAuthorizedDevices();
    return () => {
      subscribed.forEach((api) => {
        api.removeEventListener("connect", onDeviceChange);
        api.removeEventListener("disconnect", onDeviceChange);
      });
    };
  }, [isMonitoring, scanAuthorizedDevices]);

  const state: DeviceMonitorState = { devices, supportedAPIs };
  return {
    ...state,
    state,
    isMonitoring,
    isScanning,
    error,
    scanAuthorizedDevices,
    startMonitoring,
    stopMonitoring,
  };
}
