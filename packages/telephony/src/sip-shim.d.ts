declare module "sip" {
  type SipMessage = Record<string, unknown>;
  type SipHandler = (request: SipMessage) => void;
  type SipCallback = (response: SipMessage) => void;

  interface SipStartOptions {
    port?: number | undefined;
    udp?: boolean | undefined;
    tcp?: boolean | undefined;
    publicAddress?: string | undefined;
  }

  function start(options: SipStartOptions, handler: SipHandler): void;
  function stop(): void;
  function send(message: SipMessage, callback?: SipCallback): void;
  function makeResponse(request: SipMessage, status: number, reason: string): SipMessage;

  const sip: {
    start: typeof start;
    stop: typeof stop;
    send: typeof send;
    makeResponse: typeof makeResponse;
  };

  export default sip;
  export { start, stop, send, makeResponse };
}
