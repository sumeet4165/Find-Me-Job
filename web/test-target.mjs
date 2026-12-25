// Keep the deployed credentials paired with their own HTTPS origin.
const azure = process.env.TEST_AZURE === "1";
export const origin = azure
  ? "https://findmejob-4165.koreacentral.cloudapp.azure.com"
  : "http://127.0.0.1:5173";
export const demoFile = new URL(azure ? "../.env.azure-demo" : "../.env.demo", import.meta.url);
