// Client IP for the login limiter. In production Tailscale Serve proxies to the app over loopback, so
// adapter-node is configured (ADDRESS_HEADER=X-Forwarded-For, XFF_DEPTH=1) to read the tailnet
// client IP from the header that Serve sets. adapter-node throws when that header is missing, e.g.
// for a direct request through the optional 127.0.0.1 host port. Such requests fall into one shared
// bucket instead of failing the login with a 500, which is the behaviour without ADDRESS_HEADER.

export const UNKNOWN_CLIENT_ADDRESS = 'unknown';

let warned = false;

/** Returns `getClientAddress()`, or a shared fallback if the address cannot be determined. */
export function clientAddress(getClientAddress: () => string): string {
	try {
		const address = getClientAddress()?.trim();
		if (address) return address;
	} catch (error) {
		if (!warned) {
			warned = true;
			console.warn(`Client address unavailable, using a shared limiter bucket: ${String(error)}`);
		}
	}
	return UNKNOWN_CLIENT_ADDRESS;
}
