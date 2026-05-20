import { ref, computed } from 'vue';

/**
 * O(1) selector store keyed by id; stable list for rendering.
 */
export function useScraperSelectors() {
  /** @type {import('vue').Ref<Record<string, object>>} */
  const selectorsById = ref({});

  const selectorList = computed(() => Object.values(selectorsById.value));

  function setFromArray(rows) {
    const next = {};
    (rows || []).forEach((row) => {
      if (row?.id) next[row.id] = row;
    });
    selectorsById.value = next;
  }

  function upsert(row) {
    if (!row?.id) return;
    selectorsById.value = { ...selectorsById.value, [row.id]: row };
  }

  function remove(id) {
    if (!selectorsById.value[id]) return;
    const { [id]: _, ...rest } = selectorsById.value;
    selectorsById.value = rest;
  }

  function updatePreferred(id, preferred) {
    const cur = selectorsById.value[id];
    if (!cur) return;
    selectorsById.value = {
      ...selectorsById.value,
      [id]: { ...cur, preferred },
    };
  }

  function getById(id) {
    return selectorsById.value[id] ?? null;
  }

  return {
    selectorsById,
    selectorList,
    setFromArray,
    upsert,
    remove,
    updatePreferred,
    getById,
  };
}
