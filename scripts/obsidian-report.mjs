// Avoid printing entire embedded fonts and SVGs in diagnostics.
export default function report(results) {
  const issues = results.flatMap(result => result.warnings);
  const errors = issues.filter(issue => issue.severity === 'error').length;
  const groups = Object.groupBy(issues, issue => issue.rule);
  const lines = Object.entries(groups)
    .sort(([, a], [, b]) => b.length - a.length)
    .map(([rule, group]) => {
      const first = group[0];
      return `${group.length} × ${rule} (${first.severity}, first at ${first.line}:${first.column})`;
    });
  return [...lines, `${errors} errors, ${issues.length - errors} warnings`].join('\n') + '\n';
}
