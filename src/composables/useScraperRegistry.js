import { ref } from 'vue';
import { normalizeRegistryElements } from 'src/components/Editor/MiscellaneousData/scraperHelpers';

/**
 * Interactive element registry from element_registry messages.
 */
export function useScraperRegistry() {
  const elements = ref([]);
  const resolvedElement = ref(null);

  function setRegistry(rawElements) {
    elements.value = normalizeRegistryElements(rawElements);
  }

  function clearRegistry() {
    elements.value = [];
    resolvedElement.value = null;
  }

  /**
   * @param {string} targetId
   * @returns {RegistryElement|undefined}
   */
  function findById(targetId) {
    return elements.value.find((el) => el.id === targetId);
  }

  return {
    elements,
    resolvedElement,
    setRegistry,
    clearRegistry,
    findById,
  };
}
