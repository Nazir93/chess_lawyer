import { Controller, Get, Header } from "@nestjs/common";
import { Can } from "@nestjs/authorization";
import { CurrentUser } from "@nestjs/authentication";
import { AdminDashboardPolicy, type AuthUser } from "../../access/index.js";
import { AdminDashboardService } from "../application/admin-dashboard.service.js";

@Controller("v1/admin")
export class AdminDashboardController {
  constructor(private readonly dashboard: AdminDashboardService) {}

  @Get("dashboard")
  @Header("Cache-Control", "no-store")
  @Can(AdminDashboardPolicy, "dashboard")
  get(@CurrentUser() user: AuthUser) {
    return this.dashboard.getDashboard(user);
  }
}
