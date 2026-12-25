/**
 * Where Paystack sends a learner after paying. Every app (web, console,
 * studio) serves this at the same path, `/checkout/paystack`, so the backend
 * builds one callback address whatever app the purchase started on.
 *
 * `/dashboard/checkout/paystack` is the address this app used before and stays
 * for payments that were started with it.
 */
export { default } from "../../dashboard/checkout/paystack/page";
