export type MapFrameHandle = { send(command: object): void };
export type MapFrameProps = { source: { html: string; baseUrl: string }; onMessage(message: string): void };
