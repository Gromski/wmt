declare global {
  interface MusicKitInstance {
    authorize(): Promise<string>;
    isAuthorized: boolean;
  }

  interface Window {
    MusicKit: {
      // MusicKit JS v3: configure() is ASYNC. The instance is only registered
      // once the returned promise resolves — await it.
      configure(config: {
        developerToken: string;
        app: { name: string; build: string };
      }): Promise<MusicKitInstance>;
      // undefined until a configure() call has resolved.
      getInstance(): MusicKitInstance | undefined;
    };
  }
}

export {};
