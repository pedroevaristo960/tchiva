import fs from "fs/promises";
import path from "path";
import Ajv from "ajv";
import addFormats from "ajv-formats";

const ROOT = process.cwd();
const PROCESSED_DIR = path.join(ROOT, "data", "processed");
const REPORTS_DIR = path.join(ROOT, "data", "reports");
const SCHEMAS_DIR = path.join(ROOT, "schemas");

async function main() {
  const ajv = new Ajv({ allErrors: true });
  addFormats(ajv);

  const serviceSchema = JSON.parse(await fs.readFile(path.join(SCHEMAS_DIR, "service.schema.json"), "utf8"));
  const locationSchema = JSON.parse(await fs.readFile(path.join(SCHEMAS_DIR, "location.schema.json"), "utf8"));
  const reportSchema = JSON.parse(await fs.readFile(path.join(SCHEMAS_DIR, "quality-report.schema.json"), "utf8"));

  const validateService = ajv.compile(serviceSchema);
  const validateLocation = ajv.compile(locationSchema);
  const validateReport = ajv.compile(reportSchema);

  const servicesDir = path.join(PROCESSED_DIR, "services");
  const files = (await fs.readdir(servicesDir)).filter((f) => f.endsWith(".json")).sort();

  const seenIds = new Set();
  const allServices = [];

  for (const file of files) {
    const content = JSON.parse(await fs.readFile(path.join(servicesDir, file), "utf8"));
    for (const s of content.services || []) {
      if (seenIds.has(s.id)) {
        throw new Error(`Duplicate ID in processed dataset: ${s.id}`);
      }
      seenIds.add(s.id);
      if (!validateService(s)) {
        throw new Error(`Invalid service ${s.id}: ${JSON.stringify(validateService.errors)}`);
      }
      allServices.push(s);
    }
  }

  // Referential integrity for related_services
  for (const s of allServices) {
    for (const rel of s.related_services) {
      if (!seenIds.has(rel)) {
        throw new Error(`Broken related_services reference in ${s.id}: ${rel}`);
      }
    }
  }

  const locationsData = JSON.parse(await fs.readFile(path.join(PROCESSED_DIR, "locations.json"), "utf8"));
  for (const loc of locationsData.locations || []) {
    if (!validateLocation(loc)) {
      throw new Error(`Invalid location ${loc.id}: ${JSON.stringify(validateLocation.errors)}`);
    }
  }

  const reportData = JSON.parse(await fs.readFile(path.join(REPORTS_DIR, "data-quality-report.json"), "utf8"));
  if (!validateReport(reportData)) {
    throw new Error(`Invalid quality report: ${JSON.stringify(validateReport.errors)}`);
  }

  console.log(`Validation passed: ${allServices.length} services, ${locationsData.locations.length} locations, 0 schema/reference errors.`);
}

main().catch((err) => {
  console.error("[VALIDATE_ERROR]", err);
  process.exit(1);
});
