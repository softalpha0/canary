/** Which wallet connector to use (see wagmi.ts): MetaMask by its EIP-6963 id first, then any other announced EVM
 *  wallet except QoreX (it signs post-quantum, it isn't the EVM submitter here), then generic window.ethereum. */
export interface ConnectorLike {
  id: string;
  name: string;
}

export function preferredConnector<C extends ConnectorLike>(connectors: readonly C[]): C | undefined {
  const byId = (re: RegExp) => connectors.find((c) => re.test(c.id));
  return (
    byId(/^io\.metamask(\.flask)?$/) ??
    connectors.find((c) => c.id !== "injected" && !/qorex/i.test(`${c.id} ${c.name}`)) ??
    byId(/^injected$/)
  );
}
