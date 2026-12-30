import 'server-only';

export function logServerError(event:string,error:unknown,details:Record<string,string|number|boolean>={}) {
  // Never log request bodies, file names, invite tokens, email addresses or keys.
  const kind=error instanceof Error?error.name:'UnknownError';
  console.error(JSON.stringify({level:'error',event,kind,...details,timestamp:new Date().toISOString()}));
}
