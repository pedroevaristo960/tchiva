import fs from "fs/promises";
import path from "path";
import Ajv from "ajv";
import addFormats from "ajv-formats";
import { createServiceRepository } from "../repositories/serviceRepository.js";
import { getEnvConfig } from "./env.js";

async function readJson(filePath, fallback = null) {
  try {
    const raw = await fs.readFile(filePath, "utf8");
    return JSON.parse(raw);
  } catch (err) {
    if (err.code === "ENOENT" && fallback !== null) {
      return fallback;
    }
    throw err;
  }
}

export async function loadDataRepository({ dataPath, validateSchema = true } = {}) {
  const config = getEnvConfig();
  const baseDataDir = path.resolve(dataPath || config.dataPath);
  const processedDir = path.join(baseDataDir, "processed");
  const servicesDir = path.join(processedDir, "services");

  const files = await fs.readdir(servicesDir);
  const jsonFiles = files.filter((f) => f.endsWith(".json")).sort();

  if (jsonFiles.length === 0) {
    throw new Error(`Nenhum ficheiro de serviços processados encontrado em: ${servicesDir}`);
  }

  let serviceValidator = null;
  if (validateSchema) {
    const schemaPath = path.resolve(process.cwd(), "schemas", "service.schema.json");
    const serviceSchema = await readJson(schemaPath, null);
    if (serviceSchema) {
      const ajv = new Ajv({ allErrors: true });
      addFormats(ajv);
      serviceValidator = ajv.compile(serviceSchema);
    }
  }

  const servicesByDomain = {};
  const seenIds = new Set();

  for (const file of jsonFiles) {
    const domain = path.basename(file, ".json");
    const content = await readJson(path.join(servicesDir, file));
    const list = Array.isArray(content?.services) ? content.services : [];

    for (const item of list) {
      if (seenIds.has(item.id)) {
        throw new Error(`ID duplicado detectado ao carregar catálogo: ${item.id}`);
      }
      seenIds.add(item.id);
      if (serviceValidator && !serviceValidator(item)) {
        throw new Error(
          `Registo inválido em ${file} (${item.id}): ${JSON.stringify(serviceValidator.errors)}`
        );
      }
    }

    servicesByDomain[domain] = list;
  }

  const catalog = await readJson(path.join(processedDir, "catalog.json"), {});
  const categoriesData = await readJson(path.join(processedDir, "categories.json"), { categories: [] });
  const locationsData = await readJson(path.join(processedDir, "locations.json"), { locations: [] });
  const quarantine = await readJson(path.join(baseDataDir, "quarantine", "records.json"), {
    service_quarantines: [],
    field_quarantines: [],
  });
  const qualityReport = await readJson(path.join(baseDataDir, "reports", "data-quality-report.json"), null);

  return createServiceRepository({
    servicesByDomain,
    catalog,
    categories: categoriesData.categories || [],
    locations: locationsData.locations || [],
    quarantine,
    qualityReport,
  });
}
