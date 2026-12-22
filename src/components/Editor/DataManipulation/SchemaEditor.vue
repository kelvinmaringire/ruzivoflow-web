<template>
  <div class="editor-node-panel schema-editor-node-container">
    <div
      v-if="!hasUpstreamData"
      class="editor-node-empty text-center q-pa-xl"
    >
      <q-icon
        name="link_off"
        size="3em"
        class="q-mb-md"
      />
      <div class="text-body1">
        Connect this node to a table that already ran (Read CSV / Excel / JSON, Filter,
        Cleaning, or similar) so column names and preview are available.
      </div>
    </div>

    <template v-else>
      <div class="editor-node-intro q-mb-lg">
        <q-icon
          name="schema"
          color="primary"
          class="editor-node-intro__icon"
        />
        <p class="text-body2 editor-node-intro__text q-mb-none">
          Enable only the schema steps you need. Changes are saved when you apply;
          enabled steps run in order from top to bottom on the server.
        </p>
      </div>

      <div class="upstream-preview q-mb-md">
        <PlotlyTablePreview
          v-if="hasUpstreamTable"
          panel-key="schema-input"
          title="Data overview"
          :response-data="sourceNodeItem?.response_data"
          show-row-toggle
          v-model:preview-max-rows="previewMaxRows"
        />
        <div
          v-else
          class="editor-node-placeholder upstream-preview__empty"
        >
          <q-icon
            name="hourglass_empty"
            size="2em"
            class="q-mb-sm"
          />
          <div class="text-body2">
            Run the connected input node to show a table preview here.
          </div>
        </div>
        <div
          v-if="upstreamStatsSummary"
          class="upstream-preview__meta text-caption q-mt-xs"
        >
          {{ upstreamStatsSummary }}
        </div>
      </div>

      <div class="q-mb-md">
        <q-card
          flat
          bordered
          class="schema-overview-shell"
        >
          <q-list>
            <q-expansion-item
              v-for="entry in pipeline"
              :key="entry.step"
              v-model="stepExpanded[entry.step]"
              dense
              expand-separator
            >
              <template #header>
                <q-item-section avatar>
                  <q-icon :name="STEP_META[entry.step].icon" />
                </q-item-section>
                <q-item-section>
                  <q-item-label>{{ STEP_META[entry.step].label }}</q-item-label>
                  <q-item-label caption>
                    {{ stepExpansionCaption(entry) }}
                  </q-item-label>
                </q-item-section>
                <q-item-section side>
                  <div
                    class="row items-center no-wrap q-gutter-xs"
                    @click.stop
                  >
                    <q-toggle
                      :model-value="entry.enabled === true"
                      color="primary"
                      dense
                      :aria-label="`Include ${STEP_META[entry.step].label} when the workflow runs`"
                      @update:model-value="entry.enabled = $event"
                    />
                    <q-icon
                      name="help_outline"
                      size="sm"
                      class="text-grey-5"
                      aria-hidden="true"
                    >
                      <q-tooltip
                        anchor="center left"
                        self="center right"
                        class="bg-grey-9 text-body2"
                        :offset="[8, 0]"
                      >
                        When on, this step is included when the workflow runs on the server.
                      </q-tooltip>
                    </q-icon>
                  </div>
                </q-item-section>
              </template>

              <q-card
                flat
                bordered
                class="schema-step-card q-ma-sm"
              >
                <q-card-section class="schema-step-card__section">
                  <div class="column q-gutter-md">
                    <div
                      v-if="entry.enabled && (entry.step === 'sort' || entry.step === 'rank')"
                      class="row q-gutter-md"
                    >
                      <q-checkbox
                        v-model="entry.stable_sort"
                        label="Stable sort / ranking (deterministic ties)"
                        dark
                        class="schema-check"
                      />
                      <q-checkbox
                        v-model="entry.strict"
                        label="Strict mode (fail on invalid values)"
                        dark
                        class="schema-check"
                      />
                    </div>
                    <q-checkbox
                      v-else-if="entry.enabled && !['add_rows', 'dtypes'].includes(entry.step)"
                      v-model="entry.strict"
                      label="Strict mode (fail on invalid values)"
                      dark
                      class="schema-check"
                    />

                    <template v-if="entry.step === 'add_rows'">
                      <p class="text-body2 text-grey-5 q-mb-none">
                        New rows go below the input's rows, then through the other steps.
                        Leave a field blank for no value.
                      </p>
                      <q-banner
                        v-if="staleColumns(entry).length"
                        dense
                        rounded
                        class="bg-warning text-black"
                      >
                        No longer in the input: {{ staleColumns(entry).join(', ') }}.
                        The values typed for them are discarded when you apply.
                      </q-banner>
                      <div
                        v-if="entry.config.rows.length"
                        class="schema-rows-scroll"
                      >
                        <table class="schema-rows-table">
                          <thead>
                            <tr>
                              <th scope="col">
                                #
                              </th>
                              <th
                                v-for="col in availableColumns"
                                :key="col"
                                scope="col"
                              >
                                {{ col }}
                                <span
                                  v-if="inputTypes[col]"
                                  class="text-grey-6"
                                >({{ TYPE_LABELS[inputTypes[col]] }})</span>
                              </th>
                              <th aria-label="Remove row" />
                            </tr>
                          </thead>
                          <tbody>
                            <tr
                              v-for="(row, ri) in entry.config.rows"
                              :key="`row-${ri}`"
                            >
                              <td class="text-grey-6">
                                {{ ri + 1 }}
                              </td>
                              <td
                                v-for="col in availableColumns"
                                :key="col"
                              >
                                <q-select
                                  v-if="inputTypes[col] === 'bool'"
                                  v-model="row[col]"
                                  :options="booleanOptions"
                                  :aria-label="`${col}, new row ${ri + 1}`"
                                  clearable
                                  dense
                                  outlined
                                  dark
                                  class="schema-field schema-rows-table__field"
                                />
                                <q-input
                                  v-else
                                  v-model="row[col]"
                                  :type="INPUT_TYPES[inputTypes[col]] ?? 'text'"
                                  :aria-label="`${col}, new row ${ri + 1}`"
                                  dense
                                  outlined
                                  dark
                                  class="schema-field schema-rows-table__field"
                                />
                              </td>
                              <td>
                                <q-btn
                                  flat
                                  round
                                  icon="delete_outline"
                                  color="grey-5"
                                  padding="sm"
                                  :aria-label="`Remove new row ${ri + 1}`"
                                  @click="entry.config.rows.splice(ri, 1)"
                                />
                              </td>
                            </tr>
                          </tbody>
                        </table>
                      </div>
                      <q-btn
                        flat
                        no-caps
                        icon="add"
                        label="Add row"
                        padding="sm md"
                        class="self-start"
                        :disable="entry.config.rows.length >= ADD_ROWS_LIMIT"
                        @click="addRow(entry)"
                      />
                    </template>

                    <template v-else-if="entry.step === 'rename'">
                      <div
                        v-for="(row, ri) in entry.config.renames"
                        :key="`rename-${ri}`"
                        class="row q-col-gutter-sm items-end"
                      >
                        <div class="col-12 col-sm-5">
                          <q-select
                            v-model="row.from"
                            :options="columnOptions"
                            label="Column"
                            emit-value
                            map-options
                            dense
                            outlined
                            stack-label
                            dark
                            class="schema-field"
                          />
                        </div>
                        <div class="col-12 col-sm-5">
                          <q-input
                            v-model="row.to"
                            label="New name"
                            dense
                            outlined
                            stack-label
                            dark
                            class="schema-field"
                          />
                        </div>
                        <div class="col-auto q-pb-xs">
                          <q-btn
                            flat
                            round
                            icon="remove"
                            color="grey-5"
                            padding="sm"
                            aria-label="Remove rename"
                            @click="entry.config.renames.splice(ri, 1)"
                          />
                        </div>
                      </div>
                      <q-btn
                        flat
                        no-caps
                        icon="add"
                        label="Add rename"
                        padding="sm md"
                        @click="addRename(entry)"
                      />
                    </template>

                    <template v-else-if="entry.step === 'drop'">
                      <q-btn-toggle
                        :model-value="entry.config.mode"
                        :options="dropModeOptions"
                        no-caps
                        unelevated
                        dense
                        padding="xs md"
                        toggle-color="primary"
                        class="schema-mode-toggle self-start"
                        aria-label="Drop or keep the selected columns"
                        @update:model-value="setDropMode(entry, $event)"
                      />
                      <q-select
                        v-model="entry.config.columns"
                        :options="dropColumnOptions"
                        :label="entry.config.mode === 'keep'
                          ? 'Columns to keep' : 'Columns to remove'"
                        :hint="dropSummary(entry)"
                        multiple
                        use-chips
                        use-input
                        input-debounce="0"
                        @filter="filterDropColumns"
                        emit-value
                        map-options
                        dense
                        outlined
                        stack-label
                        dark
                        class="schema-field"
                      >
                        <template #no-option>
                          <q-item>
                            <q-item-section class="text-grey-5">
                              No matching columns
                            </q-item-section>
                          </q-item>
                        </template>
                      </q-select>
                    </template>

                    <template v-else-if="entry.step === 'duplicate'">
                      <div
                        v-for="(dup, di) in entry.config.duplicates"
                        :key="`dup-${di}`"
                        class="row q-col-gutter-sm items-end"
                      >
                        <div class="col-12 col-sm-5">
                          <q-select
                            v-model="dup.column"
                            :options="columnOptions"
                            label="Source column"
                            emit-value
                            map-options
                            dense
                            outlined
                            stack-label
                            dark
                            class="schema-field"
                          />
                        </div>
                        <div class="col-12 col-sm-5">
                          <q-input
                            v-model="dup.new_name"
                            label="Duplicate as"
                            dense
                            outlined
                            stack-label
                            dark
                            class="schema-field"
                          />
                        </div>
                        <div class="col-auto q-pb-xs">
                          <q-btn
                            flat
                            round
                            icon="remove"
                            color="grey-5"
                            padding="sm"
                            aria-label="Remove duplicate"
                            @click="entry.config.duplicates.splice(di, 1)"
                          />
                        </div>
                      </div>
                      <q-btn
                        flat
                        no-caps
                        icon="add"
                        label="Add duplicate"
                        padding="sm md"
                        @click="addDuplicate(entry)"
                      />
                    </template>

                    <template v-else-if="entry.step === 'dtypes'">
                      <p
                        v-if="!hasKnownDtypes"
                        class="text-body2 text-grey-5 q-mb-none"
                      >
                        Current column types appear after you apply schema and run the workflow.
                        Set a target type only on columns you want to change.
                      </p>
                      <q-expansion-item
                        v-model="dtypeOverridesExpanded"
                        dense
                        expand-separator
                        class="schema-dtype-overrides-expansion"
                        header-class="schema-dtype-overrides-expansion__header"
                      >
                        <template #header>
                          <q-item-section>
                            <q-item-label class="text-subtitle2 text-weight-medium">
                              Per-column type
                            </q-item-label>
                            <q-item-label caption>
                              {{ dtypeOverridesCaption(entry) }}
                            </q-item-label>
                          </q-item-section>
                        </template>

                        <div class="schema-dtype-table q-pa-sm">
                          <div :class="DTYPE_TABLE_HEAD_CLASS">
                            <div :class="dtypeColumnClass">
                              Column
                            </div>
                            <div
                              v-if="hasKnownDtypes"
                              :class="dtypeColumnClass"
                            >
                              Current type
                            </div>
                            <div :class="dtypeColumnClass">
                              Target type
                            </div>
                          </div>
                          <div
                            v-for="ov in entry.config.overrides"
                            :key="`dtype-${ov.column}`"
                            :class="DTYPE_TABLE_ROW_CLASS"
                          >
                            <div :class="dtypeColumnClass">
                              <div class="text-body2 schema-dtype-table__column">
                                {{ ov.column }}
                              </div>
                            </div>
                            <div
                              v-if="hasKnownDtypes"
                              :class="dtypeColumnClass"
                            >
                              <q-chip
                                v-if="ov.current_type"
                                dense
                                square
                                class="schema-dtype-chip"
                              >
                                {{ ov.current_type }}
                              </q-chip>
                              <span
                                v-else
                                class="text-caption text-grey-6"
                              >—</span>
                            </div>
                            <div :class="dtypeColumnClass">
                              <q-select
                                v-model="ov.target_type"
                                :options="dtypeTargetOptions"
                                placeholder="No change"
                                emit-value
                                map-options
                                clearable
                                dense
                                outlined
                                dark
                                hide-bottom-space
                                class="schema-field schema-dtype-target-select"
                                :aria-label="`Target type for ${ov.column}`"
                              />
                            </div>
                          </div>
                        </div>
                      </q-expansion-item>
                    </template>

                    <template v-else-if="entry.step === 'reorder'">
                      <p class="text-body2 text-grey-5 q-mb-none">
                        Column order in the output table (top = leftmost).
                      </p>
                      <q-list
                        bordered
                        separator
                        dense
                        dark
                        class="schema-reorder-list rounded-borders"
                      >
                        <q-item
                          v-for="(col, ci) in entry.config.column_order"
                          :key="`order-${col}-${ci}`"
                        >
                          <q-item-section avatar>
                            <q-icon
                              name="drag_indicator"
                              class="text-grey-6"
                            />
                          </q-item-section>
                          <q-item-section>{{ col }}</q-item-section>
                          <q-item-section side>
                            <div class="row no-wrap">
                              <q-btn
                                flat
                                dense
                                round
                                icon="arrow_upward"
                                size="sm"
                                :disable="ci === 0"
                                aria-label="Move up"
                                @click="moveColumn(entry, ci, -1)"
                              />
                              <q-btn
                                flat
                                dense
                                round
                                icon="arrow_downward"
                                size="sm"
                                :disable="ci === entry.config.column_order.length - 1"
                                aria-label="Move down"
                                @click="moveColumn(entry, ci, 1)"
                              />
                            </div>
                          </q-item-section>
                        </q-item>
                      </q-list>
                      <q-btn
                        flat
                        no-caps
                        icon="refresh"
                        label="Reset to input order"
                        padding="sm md"
                        @click="resetColumnOrder(entry)"
                      />
                    </template>

                    <template v-else-if="entry.step === 'sort'">
                      <div
                        v-for="(sk, si) in entry.config.sort_keys"
                        :key="`sort-${si}`"
                        class="row q-col-gutter-sm items-end"
                      >
                        <div class="col-12 col-sm-5">
                          <q-select
                            v-model="sk.column"
                            :options="columnOptions"
                            label="Sort by"
                            emit-value
                            map-options
                            dense
                            outlined
                            stack-label
                            dark
                            class="schema-field"
                          />
                        </div>
                        <div class="col-12 col-sm-4">
                          <q-select
                            v-model="sk.ascending"
                            :options="sortDirectionOptions"
                            label="Direction"
                            emit-value
                            map-options
                            dense
                            outlined
                            stack-label
                            dark
                            class="schema-field"
                          />
                        </div>
                        <div class="col-auto q-pb-xs">
                          <q-btn
                            flat
                            round
                            icon="remove"
                            color="grey-5"
                            padding="sm"
                            aria-label="Remove sort key"
                            @click="entry.config.sort_keys.splice(si, 1)"
                          />
                        </div>
                      </div>
                      <q-btn
                        flat
                        no-caps
                        icon="add"
                        label="Add sort key"
                        padding="sm md"
                        @click="addSortKey(entry)"
                      />
                      <q-input
                        v-model.number="entry.config.limit_rows"
                        type="number"
                        label="Limit rows after sort (optional top N)"
                        dense
                        outlined
                        stack-label
                        dark
                        clearable
                        :min="1"
                        class="schema-field"
                      />
                    </template>

                    <template v-else-if="entry.step === 'rank'">
                      <p class="text-body2 text-grey-5 q-mb-none">
                        Leave blank for default e.g. rank_sales
                      </p>
                      <div
                        v-for="(rk, ri) in entry.config.ranks"
                        :key="`rank-${ri}`"
                        class="column q-gutter-md schema-rank-block"
                      >
                        <div class="row q-col-gutter-sm items-start">
                          <div class="col-12 col-sm-4">
                            <q-select
                              v-model="rk.column"
                              :options="columnOptions"
                              label="Rank by column"
                              emit-value
                              map-options
                              dense
                              outlined
                              stack-label
                              dark
                              class="schema-field"
                            />
                          </div>
                          <div class="col-12 col-sm-4">
                            <q-input
                              v-model="rk.output_column"
                              label="Output column name"
                              dense
                              outlined
                              stack-label
                              dark
                              class="schema-field"
                            />
                          </div>
                          <div class="col-12 col-sm-3">
                            <q-select
                              v-model="rk.method"
                              :options="rankMethodOptions"
                              label="Method"
                              emit-value
                              map-options
                              dense
                              outlined
                              stack-label
                              dark
                              class="schema-field"
                            />
                          </div>
                          <div class="col-auto q-pt-xs">
                            <q-btn
                              flat
                              round
                              icon="remove"
                              color="grey-5"
                              padding="sm"
                              aria-label="Remove rank"
                              @click="entry.config.ranks.splice(ri, 1)"
                            />
                          </div>
                        </div>
                        <q-select
                          v-model="rk.partition_by"
                          :options="columnOptions"
                          label="Partition by (optional — rank within groups)"
                          multiple
                          use-chips
                          emit-value
                          map-options
                          dense
                          outlined
                          stack-label
                          dark
                          clearable
                          class="schema-field"
                        />
                      </div>
                      <q-btn
                        flat
                        no-caps
                        icon="add"
                        label="Add rank column"
                        padding="sm md"
                        @click="addRank(entry)"
                      />
                    </template>

                    <template v-else-if="entry.step === 'calculate'">
                      <p class="text-body2 text-grey-5 q-mb-sm">
                        Add columns from a formula (e.g. unit_price * quantity) or join text
                        (e.g. first_name + ' ' + surname).
                      </p>
                      <div
                        v-for="(row, ci) in entry.config.expressions"
                        :key="`calc-${ci}`"
                        class="schema-calculate-row q-mb-sm"
                      >
                        <div class="row q-col-gutter-sm items-center no-wrap">
                          <div class="col schema-calculate-row__name">
                            <q-input
                              v-model="row.output_column"
                              label="New column name"
                              dense
                              outlined
                              stack-label
                              dark
                              hide-bottom-space
                              class="schema-field"
                            />
                          </div>
                          <div class="col schema-calculate-row__expr">
                            <q-input
                              v-model="row.expression"
                              label="Formula"
                              dense
                              outlined
                              stack-label
                              dark
                              hide-bottom-space
                              class="schema-field"
                            />
                          </div>
                          <div class="col-auto">
                            <q-btn
                              flat
                              round
                              icon="remove"
                              color="grey-5"
                              padding="sm"
                              aria-label="Remove formula"
                              @click="entry.config.expressions.splice(ci, 1)"
                            />
                          </div>
                        </div>
                      </div>
                      <q-btn
                        flat
                        no-caps
                        icon="add"
                        label="Add calculated column"
                        padding="sm md"
                        @click="addCalculate(entry)"
                      />
                    </template>
                  </div>
                </q-card-section>
              </q-card>
            </q-expansion-item>
          </q-list>
        </q-card>
      </div>

      <div class="row justify-end q-mb-md">
        <q-btn
          color="primary"
          label="Apply schema"
          icon="schema"
          dense
          unelevated
          :loading="applying"
          @click="handleApply"
        />
      </div>

      <div>
        <PlotlyTablePreview
          v-if="hasResultTable"
          panel-key="schema-result"
          title="Preview table"
          :response-data="nodeItem?.response_data"
          show-row-toggle
          v-model:preview-max-rows="previewMaxRows"
          :toggle-disabled="applying"
          :loading="applying"
        />
        <template v-else-if="hasUpstreamTable">
          <PlotlyTablePreview
            panel-key="schema-result-pending"
            title="Preview table"
            :response-data="sourceNodeItem?.response_data"
          show-row-toggle
          v-model:preview-max-rows="previewMaxRows"
          />
          <div class="upstream-preview__meta text-caption q-mt-xs">
            Showing upstream copy — apply schema and run the workflow to preview transformed data.
          </div>
        </template>
        <div
          v-else
          class="editor-node-placeholder schema-result-preview__empty"
        >
          <q-icon
            name="view_column"
            size="2.5em"
            class="q-mb-sm"
          />
          <div class="text-body2">
            Run the connected input node, then apply schema and run the workflow
            to preview results here.
          </div>
        </div>
        <div
          v-if="resultStatsSummary"
          class="upstream-preview__meta text-caption q-mt-xs"
        >
          {{ resultStatsSummary }}
        </div>
      </div>
    </template>
  </div>
</template>

<script setup>
import {
  ref, computed, watch, reactive,
} from 'vue';
import { useQuasar } from 'quasar';
import { useEditorStore } from 'src/stores/editor-store';
import { extractErrorMessage } from 'src/utils/editorNodeUtils';
import { useNodePanelClear } from 'src/composables/useNodePanelClear';
import { useNodeTablePreviewRows } from 'src/composables/useNodeTablePreviewRows';
import PlotlyTablePreview from '../PlotlyTable/PlotlyTablePreview.vue';
import { hasTablePreviewData } from '../PlotlyTable/plotlyTable';
import {
  SCHEMA_VERSION,
  defaultPipeline,
  mergePipelineFromSaved,
  prunePipelineForColumns,
  validatePipeline,
  buildBackendPayload,
  buildDtypeColumnMap,
  syncDtypeOverridesForColumns,
  countExplicitDtypeOverrides,
  columnsAfterRename,
  columnsBeforeReorder,
  syncColumnReferences,
  followRenames,
  filledRows,
  staleRowColumns,
  ADD_ROWS_LIMIT,
} from './utils/schemaEditorPipeline';

defineOptions({ name: 'SchemaEditorNodePanel' });

const props = defineProps({
  nodeItemId: Number,
});

const { previewMaxRows } = useNodeTablePreviewRows();

const $q = useQuasar();
const editorStore = useEditorStore();

const applying = ref(false);
const dtypeOverridesExpanded = ref(true);

const STEP_META = {
  add_rows: { label: 'Add rows', icon: 'playlist_add' },
  rename: { label: 'Rename columns', icon: 'drive_file_rename_outline' },
  drop: { label: 'Drop or keep columns', icon: 'delete_outline' },
  duplicate: { label: 'Duplicate columns', icon: 'content_copy' },
  dtypes: { label: 'Change data types', icon: 'data_object' },
  reorder: { label: 'Reorder columns', icon: 'view_column' },
  sort: { label: 'Sort rows', icon: 'sort' },
  rank: { label: 'Rank values', icon: 'leaderboard' },
  calculate: { label: 'Calculated columns', icon: 'functions' },
};

const stepExpanded = reactive(
  Object.fromEntries(Object.keys(STEP_META).map((step) => [step, false])),
);

const dtypeTargetOptions = [
  { label: 'String / text', value: 'string' },
  { label: 'Integer', value: 'int' },
  { label: 'Float / decimal', value: 'float' },
  { label: 'Boolean', value: 'bool' },
  { label: 'Datetime', value: 'datetime' },
  { label: 'Date', value: 'date' },
  { label: 'Categorical', value: 'categorical' },
  { label: 'JSON / object', value: 'json' },
  { label: 'List / array', value: 'list' },
];

const sortDirectionOptions = [
  { label: 'Ascending', value: true },
  { label: 'Descending', value: false },
];

const TYPE_LABELS = {
  text: 'text',
  int: 'whole number',
  float: 'number',
  decimal: 'number',
  bool: 'true/false',
  date: 'date',
  datetime: 'date & time',
  duration: 'duration',
  category: 'category',
  unsupported: 'leave blank',
};

// Numbers stay plain text so a typo is reported by name, not silently emptied.
const INPUT_TYPES = { date: 'date', datetime: 'datetime-local' };

const booleanOptions = ['true', 'false'];

const dropModeOptions = [
  { label: 'Drop selected', value: 'drop' },
  { label: 'Keep selected', value: 'keep' },
];

const rankMethodOptions = [
  { label: 'Dense (no gaps within ties)', value: 'dense' },
  { label: 'Min (tie gets lowest rank)', value: 'min' },
  { label: 'Max (tie gets highest rank)', value: 'max' },
  { label: 'Average (tie gets mean rank)', value: 'average' },
  { label: 'First (competition ranking)', value: 'first' },
];

const pipeline = ref(defaultPipeline());

const nodeItem = computed(() => editorStore.node_items.find(
  (item) => item.id === props.nodeItemId,
));

const incomingConnection = computed(() => editorStore.connections.find(
  (c) => c.workflow === nodeItem.value?.workflow
    && c.targetId === nodeItem.value?.html_id,
));

const sourceNodeItem = computed(() => {
  if (!incomingConnection.value?.sourceId) return null;
  return editorStore.node_items.find(
    (n) => n.html_id === incomingConnection.value.sourceId,
  );
});

const availableColumns = computed(
  () => sourceNodeItem.value?.response_data?.stats?.column_names ?? [],
);

const hasUpstreamData = computed(() => availableColumns.value.length > 0);

const hasUpstreamTable = computed(
  () => hasTablePreviewData(sourceNodeItem.value?.response_data),
);

const hasResultTable = computed(
  () => hasTablePreviewData(nodeItem.value?.response_data),
);

function statsSummary(node) {
  const stats = node?.response_data?.stats;
  if (!stats) return '';
  const parts = [];
  if (stats.rows != null) parts.push(`${stats.rows} rows`);
  if (stats.columns != null) parts.push(`${stats.columns} columns`);
  return parts.join(' · ');
}

const upstreamStatsSummary = computed(() => statsSummary(sourceNodeItem.value));
const resultStatsSummary = computed(() => statsSummary(nodeItem.value));

/** Dtypes come from this schema editor node after init/apply — not the parent. */
const schemaEditorDtypeMap = computed(
  () => buildDtypeColumnMap(nodeItem.value?.response_data?.stats),
);

const hasKnownDtypes = computed(() => {
  const map = schemaEditorDtypeMap.value;
  return map != null && Object.keys(map).length > 0;
});

const dtypeColumnClass = computed(
  () => (hasKnownDtypes.value ? 'col-12 col-sm-4' : 'col-12 col-sm-6'),
);

const DTYPE_TABLE_HEAD_CLASS = [
  'row',
  'text-caption',
  'text-grey-5',
  'q-col-gutter-sm',
  'q-mb-xs',
  'schema-dtype-table__head',
].join(' ');

const DTYPE_TABLE_ROW_CLASS = [
  'row',
  'q-col-gutter-sm',
  'items-center',
  'schema-dtype-table__row',
].join(' ');

function dtypesPipelineEntry() {
  return pipeline.value.find((entry) => entry.step === 'dtypes') ?? null;
}

function syncPipelineDtypeOverrides() {
  if (!availableColumns.value.length) return;
  const entry = dtypesPipelineEntry();
  if (!entry) return;
  entry.config.overrides = syncDtypeOverridesForColumns(
    entry.config.overrides,
    availableColumns.value,
    schemaEditorDtypeMap.value,
  );
}

function prunePipelineWithColumns(cols) {
  pipeline.value = prunePipelineForColumns(pipeline.value, cols, {
    knownDtypeMap: schemaEditorDtypeMap.value,
  });
}

function dtypeOverridesCaption(entry) {
  const total = entry.config.overrides?.length ?? 0;
  const changed = countExplicitDtypeOverrides(entry.config.overrides);
  if (!total) return 'No columns available';
  if (!hasKnownDtypes.value) {
    return changed
      ? `${changed} column${changed === 1 ? '' : 's'} to change`
      : `${total} column${total === 1 ? '' : 's'} · pick types to change`;
  }
  return changed
    ? `${changed} of ${total} column${total === 1 ? '' : 's'} to change`
    : `${total} column${total === 1 ? '' : 's'} · no changes yet`;
}

function stepExpansionCaption(entry) {
  if (entry.enabled !== true) return 'Off — not included when pipeline runs';

  switch (entry.step) {
    case 'add_rows': {
      const n = filledRows(entry.config.rows).length;
      return n
        ? `On · ${n} new row${n === 1 ? '' : 's'}`
        : 'On · no rows typed yet';
    }
    case 'rename': {
      const n = entry.config.renames?.length ?? 0;
      return n
        ? `On · ${n} rename${n === 1 ? '' : 's'}`
        : 'On · no renames yet';
    }
    case 'drop': {
      const n = entry.config.columns?.length ?? 0;
      const verb = entry.config.mode === 'keep' ? 'keep' : 'drop';
      return n
        ? `On · ${verb} ${n} column${n === 1 ? '' : 's'}`
        : 'On · no columns selected';
    }
    case 'duplicate': {
      const n = entry.config.duplicates?.length ?? 0;
      return n
        ? `On · ${n} duplicate${n === 1 ? '' : 's'}`
        : 'On · no duplicates yet';
    }
    case 'dtypes': {
      const changed = countExplicitDtypeOverrides(entry.config.overrides);
      return changed
        ? `On · change ${changed} column type${changed === 1 ? '' : 's'}`
        : 'On · no type changes yet';
    }
    case 'reorder':
      return `On · ${entry.config.column_order?.length ?? 0} columns ordered`;
    case 'sort': {
      const n = entry.config.sort_keys?.length ?? 0;
      const limit = entry.config.limit_rows;
      return limit
        ? `On · ${n} key${n === 1 ? '' : 's'} · top ${limit}`
        : `On · ${n} sort key${n === 1 ? '' : 's'}`;
    }
    case 'rank': {
      const n = entry.config.ranks?.length ?? 0;
      return n
        ? `On · ${n} rank rule${n === 1 ? '' : 's'}`
        : 'On · no rank rules yet';
    }
    case 'calculate': {
      const n = entry.config.expressions?.length ?? 0;
      return n
        ? `On · ${n} calculated column${n === 1 ? '' : 's'}`
        : 'On · no formulas yet';
    }
    default:
      return 'On';
  }
}

function defaultColumnName() {
  return availableColumns.value[0] ?? null;
}

const columnOptions = computed(() => availableColumns.value.map(
  (col) => ({ label: col, value: col }),
));

const renamedColumns = computed(
  () => columnsAfterRename(pipeline.value, availableColumns.value),
);

const dropFilter = ref('');

const dropColumnOptions = computed(() => {
  const needle = dropFilter.value.trim().toLowerCase();
  return renamedColumns.value
    .filter((col) => String(col).toLowerCase().includes(needle))
    .map((col) => ({ label: col, value: col }));
});

function filterDropColumns(value, update) {
  update(() => {
    dropFilter.value = value;
  });
}

function setDropMode(entry, mode) {
  // A "drop" list must never silently turn into a "keep" list.
  entry.config.mode = mode;
  entry.config.columns = [];
}

function dropSummary(entry) {
  const selected = entry.config.columns?.length ?? 0;
  const total = renamedColumns.value.length;
  if (!selected) return `${total} column${total === 1 ? '' : 's'} available · type to search`;
  const verb = entry.config.mode === 'keep' ? 'Keeps' : 'Drops';
  return `${verb} ${selected} of ${total} column${total === 1 ? '' : 's'}`;
}

watch(
  () => props.nodeItemId,
  () => {
    const item = nodeItem.value;
    if (!item) return;
    const saved = item.formData?.schema_pipeline;
    const merged = Array.isArray(saved) ? mergePipelineFromSaved(saved) : defaultPipeline();
    pipeline.value = prunePipelineForColumns(merged, availableColumns.value, {
      knownDtypeMap: schemaEditorDtypeMap.value,
    });
    syncPipelineDtypeOverrides();
  },
  { immediate: true },
);

watch(availableColumns, (cols) => {
  prunePipelineWithColumns(cols);
  syncPipelineDtypeOverrides();
});

watch(schemaEditorDtypeMap, () => {
  syncPipelineDtypeOverrides();
});

// Rename, drop/keep and duplicate change which names later steps can refer to.
const columnState = computed(() => ({
  pipeline: pipeline.value,
  upstream: JSON.stringify(availableColumns.value),
  renamed: renamedColumns.value,
  remaining: JSON.stringify(columnsBeforeReorder(pipeline.value, availableColumns.value)),
}));

watch(columnState, (next, prev) => {
  const sameTable = next.pipeline === prev.pipeline && next.upstream === prev.upstream;
  const renamed = JSON.stringify(next.renamed) !== JSON.stringify(prev.renamed);
  if (sameTable && renamed) {
    followRenames(pipeline.value, prev.renamed, next.renamed);
  } else if (next.remaining === prev.remaining) {
    return;
  }
  syncColumnReferences(pipeline.value, availableColumns.value);
});

function resetColumnOrder(entry) {
  entry.config.column_order = columnsBeforeReorder(pipeline.value, availableColumns.value);
}

function moveColumn(entry, index, delta) {
  const order = entry.config.column_order;
  const next = index + delta;
  if (next < 0 || next >= order.length) return;
  const copy = [...order];
  const [item] = copy.splice(index, 1);
  copy.splice(next, 0, item);
  entry.config.column_order = copy;
}

/** Input column types, reported by this node once it has run. */
const inputTypes = computed(() => nodeItem.value?.response_data?.stats?.input_types ?? {});

function staleColumns(entry) {
  return staleRowColumns(entry.config.rows, availableColumns.value);
}

function addRow(entry) {
  entry.config.rows.push({});
}

function addRename(entry) {
  entry.config.renames.push({ from: defaultColumnName(), to: '' });
}

function addDuplicate(entry) {
  const col = defaultColumnName();
  entry.config.duplicates.push({
    column: col,
    new_name: col ? `${col}_copy` : '',
  });
}

function addSortKey(entry) {
  entry.config.sort_keys.push({ column: defaultColumnName(), ascending: true });
}

function addRank(entry) {
  const col = defaultColumnName();
  entry.config.ranks.push({
    column: col,
    output_column: col ? `rank_${col}` : '',
    method: 'dense',
    partition_by: [],
  });
}

function addCalculate(entry) {
  entry.config.expressions.push({ output_column: '', expression: '' });
}

async function handleApply() {
  // The panel has already warned about these.
  pipeline.value.filter((s) => s.step === 'add_rows').forEach((entry) => {
    staleColumns(entry).forEach((col) => {
      entry.config.rows.forEach((row) => {
        // eslint-disable-next-line no-param-reassign
        delete row[col];
      });
    });
  });

  const validationError = validatePipeline(pipeline.value);
  if (validationError) {
    $q.notify({ type: 'warning', message: validationError });
    return;
  }

  const enabledCount = pipeline.value.filter((s) => s.enabled).length;
  if (enabledCount === 0) {
    $q.notify({ type: 'warning', message: 'Enable at least one schema step before applying.' });
    return;
  }

  applying.value = true;
  try {
    const payload = buildBackendPayload(pipeline.value, nodeItem.value.id);
    nodeItem.value.formData = payload;
    await editorStore.editNodeItemFormData(nodeItem.value);
    syncPipelineDtypeOverrides();
    $q.notify({
      type: 'positive',
      message: `Schema applied successfully (v${SCHEMA_VERSION})`,
    });
  } catch (err) {
    const detail = extractErrorMessage(err);
    $q.notify({
      type: 'negative',
      message: detail ? `Failed: ${detail}` : 'Failed to apply schema',
      timeout: detail && detail.length > 80 ? 8000 : 4000,
    });
  } finally {
    applying.value = false;
  }
}

const { clearConfiguration } = useNodePanelClear({
  nodeItem,
  $q,
  resetLocalState: () => {
    pipeline.value = prunePipelineForColumns(defaultPipeline(), availableColumns.value, {
      knownDtypeMap: schemaEditorDtypeMap.value,
    });
    syncPipelineDtypeOverrides();
    Object.keys(stepExpanded).forEach((step) => {
      stepExpanded[step] = false;
    });
  },
  buildFormPayload: () => buildBackendPayload(pipeline.value, nodeItem.value.id),
  isBusy: applying,
  successMessage: 'Schema configuration cleared',
  errorMessage: 'Failed to clear schema configuration',
});

defineExpose({
  clearConfiguration,
});
</script>

<style scoped lang="scss">
@import '../../../css/node-panel-shared.scss';

.upstream-preview__meta {
  color: var(--enp-text-muted, rgba(203, 213, 225, 0.72));
}

.upstream-preview__empty,
.schema-result-preview__empty {
  min-height: min(120px, 18vh);
  padding: 16px 12px;
}

.schema-overview-shell {
  background: rgba(2, 6, 23, 0.35);
  border-color: var(--enp-border-soft, rgba(148, 163, 184, 0.16));
  border-radius: var(--enp-radius-sm, 10px);
  overflow: visible;
}

.schema-overview-shell :deep(.q-expansion-item__content) {
  overflow: visible;
}

.schema-step-card {
  background: rgba(2, 6, 23, 0.35);
  border-color: var(--enp-border-soft, rgba(148, 163, 184, 0.16));
  border-radius: var(--enp-radius-sm, 10px);
  overflow: visible;
}

.schema-step-card__section {
  padding: 14px 16px 18px;
}

.schema-field :deep(.q-field__control) {
  min-height: 40px;
  background: rgba(2, 6, 23, 0.35);
}

.schema-field :deep(.q-field--outlined .q-field__control:before) {
  border-color: rgba(148, 163, 184, 0.38);
}

.schema-field :deep(.q-field__label) {
  font-size: 11px;
}

.schema-field :deep(.q-field__native),
.schema-field :deep(.q-field__input) {
  font-size: 14px;
}

.schema-check :deep(.q-checkbox__label) {
  font-size: 14px;
  line-height: 1.45;
  padding-top: 2px;
}

.schema-reorder-list {
  max-height: 280px;
  overflow-y: auto;
}

.schema-rows-scroll {
  overflow: auto;
  max-height: 360px;
}

.schema-rows-table {
  border-collapse: collapse;
  font-size: 13px;

  th,
  td {
    padding: 4px 6px;
    text-align: left;
    white-space: nowrap;
  }
}

.schema-rows-table__field {
  width: 160px;
}

.schema-rank-block {
  padding-bottom: 8px;
  border-bottom: 1px solid var(--enp-border-fine, rgba(148, 163, 184, 0.14));
}

.schema-rank-block:last-of-type {
  border-bottom: none;
}

.schema-calculate-row__name {
  flex: 0 1 200px;
  min-width: 0;
}

.schema-calculate-row__expr {
  flex: 1 1 0;
  min-width: 0;
}

@media (max-width: 599px) {
  .schema-calculate-row .row {
    flex-wrap: wrap;
  }

  .schema-calculate-row__name,
  .schema-calculate-row__expr {
    flex: 1 1 100%;
  }
}

.schema-dtype-overrides-expansion {
  border: 1px solid var(--enp-border-soft, rgba(148, 163, 184, 0.16));
  border-radius: var(--enp-radius-sm, 10px);
  overflow: hidden;
}

.schema-dtype-overrides-expansion :deep(.schema-dtype-overrides-expansion__header) {
  min-height: 44px;
}

.schema-dtype-table__head {
  padding: 0 4px;
}

.schema-dtype-table__row {
  padding: 6px 4px;
  border-top: 1px solid var(--enp-border-fine, rgba(148, 163, 184, 0.14));
}

.schema-dtype-table__column {
  font-weight: 500;
  word-break: break-word;
}

.schema-dtype-chip {
  background: rgba(148, 163, 184, 0.12);
  color: var(--enp-text-muted, rgba(203, 213, 225, 0.85));
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 12px;
}

.schema-dtype-target-select :deep(.q-field__native) {
  min-height: 36px;
}

.schema-dtype-target-select :deep(.q-field__control) {
  min-height: 36px;
}
</style>
