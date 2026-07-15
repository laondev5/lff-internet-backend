import { env } from "../../config/env";
import { RealOmadaClient } from "./omadaClient";
import { MockOmadaClient } from "./mockClient";
import { OmadaClient } from "./types";

export const omadaClient: OmadaClient = env.omada.mock
  ? new MockOmadaClient()
  : new RealOmadaClient();

export * from "./types";
