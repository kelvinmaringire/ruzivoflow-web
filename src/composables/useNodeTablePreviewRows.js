import { ref } from 'vue';
import { readPreviewMaxRowsFromFormData } from 'src/components/Editor/PlotlyTable/plotlyTable';

/** Shared 5 / 10 row toggle state for PlotlyTablePreview in node panels. */
export function useNodeTablePreviewRows(initialRows = 5) {
  const previewMaxRows = ref(initialRows);

  function syncPreviewMaxRowsFromFormData(formData) {
    previewMaxRows.value = readPreviewMaxRowsFromFormData(formData);
  }

  return {
    previewMaxRows,
    syncPreviewMaxRowsFromFormData,
  };
}
