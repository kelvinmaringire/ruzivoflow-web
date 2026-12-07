# Node Items Documentation

## Current Node Items & Their Purpose

### Data Input Nodes

- **ReadJSON** — Load JSON files into pandas DataFrames
- **ReadCSV** — Load CSV files into pandas DataFrames
- **ReadExcel** — Load Excel files (.xlsx, .xls) into pandas DataFrames
- **RestAPI** — Fetch data from APIs and convert responses to DataFrames

### Planned Transformation Nodes

- **Filter** — Filter rows by conditions (e.g., `df[df['column'] > 100]`)
- **Schema Editor** — Rename, drop, reorder, duplicate columns, types, sort, rank, derived columns
- **Cleaning** — Handle missing values, duplicates, data types, outliers
- **Aggregation** — Groupby, sum, mean, count, etc.
- **Save File** — Export to CSV, Excel, JSON, etc.

## SQL Reader Naming Suggestions

For a node that reads from SQLite, PostgreSQL, and MySQL, consider:

1. **"Read SQL"** — Simple and consistent with ReadCSV/ReadJSON
2. **"Read Database"** — Generic but clear
3. **"SQL Query"** — Emphasizes querying
4. **"Database Reader"** — Descriptive

**Recommendation:** **"Read SQL"** — matches your naming pattern.

## Essential Additional Node Items

To cover common workflows, add:

1. **Join/Merge** — Combine DataFrames (inner, left, right, outer)
2. **Sort** — Sort by columns (ascending/descending)
3. **Group By** — Group and aggregate (sum, mean, count, etc.)
4. **Pivot** — Reshape data (pivot tables)
5. **Transform** — Apply custom functions/expressions
6. **Drop Duplicates** — Remove duplicate rows
7. **Rename Columns** — Rename column names
8. **Add Column** — Create calculated columns
9. **Union/Concat** — Stack DataFrames vertically
10. **Sample** — Random sampling of rows

## Minimal "Do Everything" Set

For a minimal set that covers most workflows:

### Input (4 nodes):
- Read CSV
- Read Excel
- Read JSON
- Read SQL (new)

### Transform (6 nodes):
- Filter Rows
- Schema Editor
- Clean Data (handles missing values, duplicates, types)
- Join/Merge
- Aggregate
- Sort

### Output (1 node):
- Save File

**Total: 11 nodes** — covers most common data pipelines.

## Implementation Priority

### Phase 1 (Core):
1. Read SQL
2. Filter Rows
3. Schema Editor
4. Save File

### Phase 2 (Essential):
5. Clean Data
6. Aggregate
7. Join/Merge

### Phase 3 (Advanced):
8. Sort
9. Transform
10. Pivot

---

## Next Steps

Should I create the **Read SQL** component next, or extend Filter / Schema Editor?
