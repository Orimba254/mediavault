// Only called with developer-authored SQL, never with user-supplied SQL strings.
export function translate(sql){
 let s=sql.trim();if(/^PRAGMA\b/i.test(s)||/^CREATE (?:TABLE|INDEX) IF NOT EXISTS\b/i.test(s))return null;
 if(s==='BEGIN IMMEDIATE')return 'BEGIN';
 if(/^INSERT OR IGNORE INTO notification_reads\b/.test(s))s=s.replace('INSERT OR IGNORE','INSERT')+' ON CONFLICT DO NOTHING';
 s=s.replace(/\browid\b/g,'mv_order').replace(/json_each\(\?\)/g,'jsonb_array_elements_text(?::jsonb) AS items(value)').replace(/\bIS NOT\s+(excluded\.)/gi,'IS DISTINCT FROM $1').replace(/title COLLATE NOCASE/g,'lower(title)').replace(/instr\((search_public|search_private),\?\)/g,'strpos($1,?)');
 let n=0;return s.replace(/\?/g,()=>'$'+(++n));
}
