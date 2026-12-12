// An omitted/null status is unknown, not a failure or success.
export function connectionState(value:unknown):'responding'|'needs-checking'|'not-reported'{
 return value===true?'responding':value===false?'needs-checking':'not-reported';
}
