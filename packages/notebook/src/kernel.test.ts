import { beforeEach, describe, expect, it, vi } from "vitest";

import { KernelClient } from "./kernel";
import type { Output } from "./types";

interface Sent {
  header: { msg_id: string; msg_type: string };
  content: Record<string, unknown>;
}
interface Socket {
  onMessage: (data: unknown) => void;
  onStatusChange: (connected: boolean) => void;
}

const fake = vi.hoisted(() => ({
  api: { get: vi.fn(), post: vi.fn() },
  sent: [] as unknown[],
  socket: null as unknown,
  open: true,
}));
vi.mock("@datarango/api", () => ({
  getApi: () => fake.api,
  connectGatewayChannel: (options: unknown) => {
    fake.socket = options;
    return {
      send: (data: unknown) => fake.open && fake.sent.push(data) > 0,
      close: () => undefined,
    };
  },
}));

const socket = () => fake.socket as Socket;
const sent = () => fake.sent as Sent[];
const last = () => sent()[sent().length - 1]!;

/** A message from the kernel, in answer to `parent` when there is one. */
const say = (msg_type: string, content: Record<string, unknown>, parent?: string) =>
  socket().onMessage({
    header: { msg_type },
    parent_header: parent ? { msg_id: parent } : {},
    content,
  });

const handlers = () => ({ onOutput: vi.fn(), onClear: vi.fn(), onExecutionCount: vi.fn() });

const connected = async (state = "idle") => {
  fake.api.get.mockImplementation((path: string) =>
    Promise.resolve(path.endsWith("/api/kernels") ? [{ id: "k1" }] : { execution_state: state }),
  );
  const client = new KernelClient("s1");
  await client.connect();
  socket().onStatusChange(true);
  await vi.waitFor(() => expect(last()?.header.msg_type).toBe("kernel_info_request"));
  return client;
};

const settled = async (promise: Promise<unknown>) => {
  let value: unknown = "still running";
  void promise.then((v) => (value = v));
  await new Promise((resolve) => setTimeout(resolve));
  return value;
};

beforeEach(() => {
  fake.api.get.mockReset();
  fake.api.post.mockReset().mockResolvedValue({ id: "new" });
  fake.sent.length = 0;
  fake.open = true;
});

describe("connecting", () => {
  it("reuses the running kernel, and shows it busy when it is mid-run", async () => {
    const client = await connected("busy");
    expect(fake.api.post).not.toHaveBeenCalled();
    expect(client.status).toBe("busy");
  });

  it("starts a kernel when none is running", async () => {
    fake.api.get.mockResolvedValue([]);
    await new KernelClient("s1").connect();
    expect(fake.api.post).toHaveBeenCalledWith("/notebook/kernels/s1/api/kernels", {
      name: "python3",
    });
  });
});

describe("running code", () => {
  it("is done once both the reply and idle are in, whichever comes first", async () => {
    const client = await connected();
    for (const replyFirst of [true, false]) {
      const run = client.execute("1", handlers());
      const id = last().header.msg_id;
      const reply = () => say("execute_reply", { status: "ok" }, id);
      const idle = () => say("status", { execution_state: "idle" }, id);
      (replyFirst ? reply : idle)();
      expect(await settled(run)).toBe("still running");
      (replyFirst ? idle : reply)();
      expect(await settled(run)).toEqual({ status: "ok" });
    }
  });

  it("hands each output to the cell that asked, and to no other", async () => {
    const client = await connected();
    const first = handlers();
    const second = handlers();
    void client.execute("a", first);
    const id = last().header.msg_id;
    void client.execute("b", second);

    say("execute_input", { execution_count: 7 }, id);
    say("stream", { name: "stdout", text: "hi" }, id);
    say("clear_output", { wait: true }, id);
    say("stream", { name: "stdout", text: "from another tab" }, "someone-else");

    expect(first.onExecutionCount).toHaveBeenCalledWith(7);
    expect(first.onOutput.mock.calls).toEqual([
      [{ output_type: "stream", name: "stdout", text: "hi" } satisfies Output],
    ]);
    expect(first.onClear).toHaveBeenCalledWith(true);
    expect(second.onOutput).not.toHaveBeenCalled();
  });

  it("gives up at once when the socket is closed", async () => {
    const client = await connected();
    fake.open = false;
    expect(await client.execute("1", handlers())).toEqual({ status: "aborted" });
  });

  it("gives up on a run when the connection drops", async () => {
    const client = await connected();
    const run = client.execute("1", handlers());
    socket().onStatusChange(false);
    expect(await settled(run)).toEqual({ status: "aborted" });
    expect(client.status).toBe("disconnected");
  });
});

describe("a kernel that dies by itself", () => {
  // The messages a real Jupyter server sends when a cell runs out of memory.
  it("ends the run, and is ready again once the new kernel answers", async () => {
    const client = await connected();
    const run = client.execute("x = [0] * 10**12", handlers());
    say("status", { execution_state: "busy" }, last().header.msg_id);

    say("status", { execution_state: "restarting" });
    expect(await settled(run)).toEqual({ status: "aborted" });
    expect(last().header.msg_type).toBe("kernel_info_request");
    const question = last().header.msg_id;

    say("status", { execution_state: "starting" });
    expect(client.status).toBe("starting");
    say("status", { execution_state: "busy" }, question);
    say("status", { execution_state: "idle" }, question);
    expect(client.status).toBe("idle");
  });

  it("ends the run when the kernel can't be restarted", async () => {
    const client = await connected();
    const run = client.execute("1", handlers());
    say("status", { execution_state: "dead" });
    expect(await settled(run)).toEqual({ status: "aborted" });
    expect(client.status).toBe("dead");
  });
});
