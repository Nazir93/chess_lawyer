import { Injectable } from "@nestjs/common";

/**
 * After SIGTERM, /ready returns 503 so Caddy drains traffic before process exit.
 * Spec 0031 AC-3: flag must flip BEFORE Nest destroys the DB pool.
 * main.api.ts arms SIGTERM/SIGINT → beginDrain() → wait 5s → app.close().
 */
@Injectable()
export class DrainService {
  private draining = false;

  isDraining(): boolean {
    return this.draining;
  }

  beginDrain(): void {
    this.draining = true;
  }
}
