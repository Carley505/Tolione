export class PortalActionError extends Error {
  status: number;

  constructor(message: string, status = 400) {
    super(message);
    this.name = "PortalActionError";
    this.status = status;
  }
}
