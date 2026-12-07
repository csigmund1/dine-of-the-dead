/**
 * What a "check" function finds out (cookCheck, hireCheck, buyCheck, expandCheck): either 'ok'
 * together with what the action needs, so the action doesn't look it up again, or why not.
 * Checks change nothing; menus use them to grey out what can't be done.
 */
export type Check<Result extends string, Found extends object> =
  ({ result: 'ok' } & Found) | { result: Exclude<Result, 'ok'> };
