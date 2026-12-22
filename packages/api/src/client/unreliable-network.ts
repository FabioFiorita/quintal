import { onlineManager } from "@tanstack/react-query";

export type Delivery = "answered" | "request_lost" | "answer_lost" | "server_down";
export type Connection = "online" | "offline" | "no_internet";

export interface Trip {
  readonly delivery: Delivery;
  readonly latency: number;
}

const smooth: Trip = { delivery: "answered", latency: 10 };

function pass(milliseconds: number) {
  return new Promise<void>((resolve) => {
    setTimeout(resolve, milliseconds);
  });
}

export function unreliableNetwork(server: typeof fetch) {
  let connection: Connection = "online";
  let trips: Trip[] = [];

  return {
    plan(next: readonly Trip[]) {
      trips = [...next];
    },
    connect(next: Connection) {
      connection = next;
      onlineManager.setOnline(next !== "offline");
    },
    phone() {
      let running = true;

      async function travel(milliseconds: number, signal: AbortSignal, lost: boolean) {
        await pass(milliseconds);
        if (!running) await new Promise<never>(() => {});
        signal.throwIfAborted();
        if (lost || connection !== "online") throw new TypeError("Network request failed");
      }

      const send: typeof fetch = async (input, init) => {
        const { delivery, latency } = trips.shift() ?? smooth;
        const request = new Request(input, init);
        await travel(latency, request.signal, delivery === "request_lost");
        const answer =
          delivery === "server_down"
            ? new Response("<h1>Error 1101</h1>", { status: 500 })
            : await server(request);
        await travel(latency, request.signal, delivery === "answer_lost");
        return answer;
      };

      return {
        fetch: send,
        kill() {
          running = false;
        },
      };
    },
  };
}
