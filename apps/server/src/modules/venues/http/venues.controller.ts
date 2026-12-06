import { Controller, Get } from "@nestjs/common";
import { Can } from "@nestjs/authorization";
import { MatrixPolicy } from "../../access/index.js";
import { VenuesService } from "../application/venues.service.js";

@Controller("v1/venues")
export class VenuesController {
  constructor(private readonly venues: VenuesService) {}

  @Get()
  @Can(MatrixPolicy, "venuesRead")
  async list() {
    return this.venues.listMember();
  }
}
