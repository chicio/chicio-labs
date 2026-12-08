import { productionHosts } from "@/types/configuration/production-hosts";

export const isProductionHost = (hostName: string): boolean => productionHosts.includes(hostName);
