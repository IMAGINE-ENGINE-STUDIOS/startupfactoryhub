// A small Chrome DevTools Protocol client: one socket, one page at a time.

export class Cdp {
  private id = 0;
  private waiting = new Map<
    number,
    { resolve: (v: any) => void; reject: (e: Error) => void }
  >();
  private listeners: ((method: string, params: any, session?: string) => void)[] = [];
  session: string | undefined;

  private constructor(private ws: WebSocket) {
    ws.onmessage = (ev) => {
      const m = JSON.parse(String(ev.data));
      if (m.id) {
        const w = this.waiting.get(m.id);
        this.waiting.delete(m.id);
        if (m.error) w?.reject(new Error(m.error.message ?? "browser error"));
        else w?.resolve(m.result);
      } else {
        for (const l of this.listeners) l(m.method, m.params, m.sessionId);
      }
    };
    ws.onclose = () => {
      for (const w of this.waiting.values()) w.reject(new Error("browser disconnected"));
      this.waiting.clear();
    };
  }

  static open(url: string): Promise<Cdp> {
    return new Promise((resolve, reject) => {
      const ws = new WebSocket(url);
      const timer = setTimeout(() => {
        ws.close();
        reject(new Error("browser connection timed out"));
      }, 20_000);
      ws.onopen = () => {
        clearTimeout(timer);
        resolve(new Cdp(ws));
      };
      ws.onerror = () => {
        clearTimeout(timer);
        reject(new Error("browser connection failed"));
      };
    });
  }

  on(l: (method: string, params: any, session?: string) => void) {
    this.listeners.push(l);
  }

  send(method: string, params: Record<string, unknown> = {}, session = this.session): Promise<any> {
    if (this.ws.readyState !== 1) return Promise.reject(new Error("browser disconnected"));
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.waiting.delete(id);
        reject(new Error(`${method} timed out`));
      }, 20_000);
      this.waiting.set(id, {
        resolve: (v) => (clearTimeout(timer), resolve(v)),
        reject: (e) => (clearTimeout(timer), reject(e)),
      });
      this.ws.send(JSON.stringify({ id, method, params, ...(session ? { sessionId: session } : {}) }));
    });
  }

  close() {
    try {
      this.ws.close();
    } catch {
      /* already closed */
    }
  }
}
