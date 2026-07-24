import ApiBaseAdmin from "@/shared/services/ApiBaseAdmin";
import { News, Portal } from "@/shared/types/landingPage";

export const landingService = {
  async getPortal(): Promise<Portal> {
    return await ApiBaseAdmin.get<Portal>("/api/v1/admin/portal");
  },

  async getNews(): Promise<News[]> {
    return await ApiBaseAdmin.get<News[]>("/api/v1/admin/news?publish=true");
  },
};
