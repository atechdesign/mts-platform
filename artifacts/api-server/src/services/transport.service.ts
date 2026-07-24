import { db } from "../db";
import { transportVehiclesTable, transportRoutesTable, transportPermitsTable, transportCheckpointsTable } from "../db/schema";
import { eq } from "drizzle-orm";

type TransportPermitStatus =
  | "waiting"
  | "in_transit"
  | "arrived_checkpoint"
  | "exported"
  | "mismatch";

export class TransportService {
  static async getDashboardSummary() {
    const vehicles = await db.select().from(transportVehiclesTable);
    const routes = await db.select().from(transportRoutesTable);
    const permits = await db.select().from(transportPermitsTable);

    const mappedVehicles = vehicles.map(v => ({
      id: v.id,
      plate: v.plate,
      type: v.type,
      capacity: v.capacity ? `${v.capacity} ໂຕນ` : "",
      company: v.companyName,
      status: v.status
    }));

    const mappedRoutes = routes.map(r => ({
      id: r.id,
      name: r.name,
      distance: r.distanceKm ? `${r.distanceKm} km` : "",
      duration: r.estimatedHours ? `${r.estimatedHours} ຊມ` : "",
      status: r.status,
      // Default to empty strings or 0 since we don't have this in schema yet
      mineral: "", 
      trips: 0
    }));

    const mappedPermits = permits.map(p => {
      const vehicle = vehicles.find(v => v.id === p.vehicleId);
      const route = routes.find(r => r.id === p.routeId);
      return {
        id: p.id,
        permitNo: p.permitNo,
        plate: vehicle?.plate || "",
        driver: p.driverName,
        mineral: p.mineralType,
        quantity: p.quantity ? `${p.quantity} ${p.unit}` : "",
        origin: route?.origin || "",
        destination: route?.destination || "",
        status: p.status
      };
    });

    return {
      vehicles: mappedVehicles,
      routes: mappedRoutes,
      permits: mappedPermits
    };
  }

  static async getCheckpointInspection() {
    const dbCheckpoints = await db.select().from(transportCheckpointsTable);
    const dbPermits = await db.select().from(transportPermitsTable);

    const CHECKPOINTS = dbCheckpoints.map(cp => ({
      id: cp.id,
      name: cp.name,
      nameEn: cp.nameEn,
      country: cp.country,
      officers: cp.officers
    }));

    const INITIAL_PERMITS = dbPermits.map(p => ({
      id: p.permitNo,
      company: p.companyName,
      mineral: p.mineralType,
      mineralEn: p.mineralTypeEn,
      qty: p.quantity ? `${p.quantity} ${p.unit || ''}`.trim() : "",
      plate: p.plate,
      driver: p.driverName,
      destinationCheckpointId: p.destinationCheckpointId,
      status: p.status,
      permitDate: p.permitDate,
      arrivalTime: p.arrivalTime,
    }));

    const AI_ALERTS: any[] = [];

    return { CHECKPOINTS, INITIAL_PERMITS, AI_ALERTS };
  }

  static async getTransportPermitOverview() {
    return { CHART: [], ROWS: [] };
  }

  static async getCheckpointOfficer() {
    const dbCheckpoints = await db.select().from(transportCheckpointsTable);
    const dbPermits = await db.select().from(transportPermitsTable);

    const CHECKPOINTS = dbCheckpoints.map(cp => ({
      id: cp.id,
      name: cp.name,
      nameEn: cp.nameEn,
      country: cp.country,
      region: cp.region,
      officers: cp.officers
    }));

    const INITIAL_PERMITS = dbPermits.map(p => ({
      id: p.permitNo,
      company: p.companyName,
      mineral: p.mineralType,
      mineralEn: p.mineralTypeEn,
      qty: p.quantity ? `${p.quantity} ${p.unit || ''}`.trim() : "",
      plate: p.plate,
      driver: p.driverName,
      driverLicense: p.driverLicense,
      origin: p.origin,
      destinationCheckpointId: p.destinationCheckpointId,
      status: p.status,
      permitDate: p.permitDate,
      arrivalTime: p.arrivalTime,
      concession: p.concession
    }));

    return { CHECKPOINTS, INITIAL_PERMITS };
  }

  static async getPermitHistory() {
    return { CHART: [], ROWS: [] };
  }

  static async updatePermitStatus(
    permitNo: string,
    payload: { status: TransportPermitStatus; arrivalTime?: string | null },
  ) {
    const result = await db
      .update(transportPermitsTable)
      .set({
        status: payload.status,
        arrivalTime: payload.arrivalTime ?? null,
        updatedAt: new Date(),
      })
      .where(eq(transportPermitsTable.permitNo, permitNo))
      .returning({
        permitNo: transportPermitsTable.permitNo,
        status: transportPermitsTable.status,
        arrivalTime: transportPermitsTable.arrivalTime,
      });

    return result[0] ?? null;
  }

  static async getTracking() {
    return {
      PERMIT_DATA: [],
      VEHICLE_DATA: [],
      ROUTE_DATA: [],
      GPS_VEHICLES: [],
      VEHICLE_TYPE_BREAKDOWN: [],
      TRIP_COUNT_DATA: [],
      OVERLOADED_VEHICLES: [],
      UNAUTHORIZED_VEHICLES: [],
      MAP_LOCATIONS: [],
      MAP_ROUTES: [],
    };
  }
}
