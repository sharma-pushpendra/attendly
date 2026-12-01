// Re-export hook from context in a dedicated file so fast-refresh works correctly.
// (The rule requires files that export hooks to export only components or only hooks.)
export { useAttendly } from './AttendlyContext';
