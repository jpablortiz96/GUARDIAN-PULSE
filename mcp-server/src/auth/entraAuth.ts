import { ConfidentialClientApplication, type ClientCredentialRequest } from "@azure/msal-node";

const GRAPH_SCOPES = ["https://graph.microsoft.com/.default"];
const REFRESH_BUFFER_MS = 5 * 60 * 1000;

type CachedToken = {
  token: string;
  expiresAt: number;
};

let cachedToken: CachedToken | null = null;
let cachedClient: ConfidentialClientApplication | null = null;

const getAzureCredentials = (): {
  tenantId: string;
  clientId: string;
  clientSecret: string;
} => {
  const tenantId = process.env.AZURE_TENANT_ID?.trim();
  const clientId = process.env.AZURE_CLIENT_ID?.trim();
  const clientSecret = process.env.AZURE_CLIENT_SECRET?.trim();

  if (!tenantId || !clientId || !clientSecret) {
    throw new Error("Azure credentials not configured");
  }

  return { tenantId, clientId, clientSecret };
};

const getMsalClient = (): ConfidentialClientApplication => {
  if (cachedClient) {
    return cachedClient;
  }

  const { tenantId, clientId, clientSecret } = getAzureCredentials();
  cachedClient = new ConfidentialClientApplication({
    auth: {
      authority: `https://login.microsoftonline.com/${tenantId}`,
      clientId,
      clientSecret
    }
  });

  return cachedClient;
};

export const getGraphToken = async (): Promise<string> => {
  const now = Date.now();
  if (cachedToken && cachedToken.expiresAt - now > REFRESH_BUFFER_MS) {
    return cachedToken.token;
  }

  const request: ClientCredentialRequest = {
    scopes: GRAPH_SCOPES
  };

  const result = await getMsalClient().acquireTokenByClientCredential(request);
  if (!result?.accessToken) {
    throw new Error("Unable to acquire Microsoft Graph access token");
  }

  cachedToken = {
    token: result.accessToken,
    expiresAt: result.expiresOn?.getTime() ?? now + 60 * 60 * 1000
  };

  return cachedToken.token;
};
