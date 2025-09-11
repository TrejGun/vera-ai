import {fileURLToPath} from "url";
import {dirname, resolve} from "path";

import XLSX from "xlsx";

// resolving relative path
const workbookPath = resolve(resolve(dirname(fileURLToPath(import.meta.url)), "../../"), "data/BooksDatasetClean.xlsx");

// Pick the sheet
const workbook = XLSX.readFile(workbookPath);
const sheetName = workbook.SheetNames[0];
const sheet = workbook.Sheets[sheetName];

// Get the data
export const books: Record<string, any>[] = XLSX.utils.sheet_to_json(sheet);

