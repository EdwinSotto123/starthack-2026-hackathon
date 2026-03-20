/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Base URL of the ChainIQ FastAPI backend. Defaults to the Azure production URL. */
  readonly VITE_API_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

declare module '*?raw' {
  const content: string;
  export default content;
}
