# From Tornado to Tacit

**[Try the interactive demo](https://threepanelcrimes.github.io/tornado-to-tacit/)** · [View the Starfish patch](Starfish-onboarding.patch) · [See the mobile layout](preview/Mobile.png)

An independent onboarding concept for Tacit Starfish. A first-time visitor can use the [existing Tornado link](https://tacit.finance/starfish/?move=tornado) and still wonder why the wallet asks for two signatures, how to find a saved note or when a deposit is complete. This proposal answers those questions beside the form.

The public demo is a walkthrough. It cannot connect a wallet, accept a note or move funds. All assets load from the same site. There are no analytics or third-party scripts.

[![Four-step migration walkthrough](preview/Walkthrough.png)](https://threepanelcrimes.github.io/tornado-to-tacit/)

## The proposed Starfish integration

1. Explain wallet setup and why the same account matters on the next visit.
2. Show the three options for adding notes and explain what stays private before note entry.
3. Make the net amount, fees and privacy implications of opting into points explicit.
4. Explain the pending deposit, balance check and how to resume an interrupted move.

[Desktop integration](preview/Desktop.png) · [Privacy disclosure](preview/Privacy.png) · [Demo source](docs/) · [Build source](source/)

## Review the code

**Existing Starfish page.** [The patch](Starfish-onboarding.patch) adds HTML and CSS only. It appears when Tornado Cash is selected, including on the existing direct link. The step indicator follows visible form state and is never a transaction receipt. The patch targets [Tacit revision 520f166](https://github.com/z0r0z/tacit/tree/520f16636b908eb812276296fe6f0a39b8cf12b5). From a clean Tacit checkout, run the following with the path to this repository.

```sh
git apply --check /path/to/tornado-to-tacit/Starfish-onboarding.patch
git apply /path/to/tornado-to-tacit/Starfish-onboarding.patch
```

**Dedicated .wei frontend.** The separate review build opens the migration form at the site root without forwarding visitors to another site. It uses the original Starfish wallet, JavaScript and WebAssembly. [The entry script](source/entry.js) selects Tornado mode at startup without accessing the wallet or form. The [build script](source/build.py) checks the hashes of 109 inputs before assembling the site. It also generates the patch above.

> The integration uses mainnet contracts. Review it with an isolated browser and no wallet, real notes or funds. GitHub Pages serves only the walkthrough in `docs/`.

To reproduce the review build, use Python 3.10+ and a clean, **unpatched** checkout of the pinned Tacit revision with LF line endings. Run these commands from this repository. The output directory must be new.

```sh
python3 source/build.py /path/to/tacit/dapp build
python3 -m http.server 4173 --bind 127.0.0.1 --directory build/site
```

Open [the local review build](http://127.0.0.1:4173/). To serve only the public demo, use `--directory docs` instead.

## Privacy and hosting

The intended .wei deployment uses a dedicated [Wei Name Service name with an IPFS contenthash](https://github.com/z0r0z/wei-names#ipfs-contenthash). The reviewed app directory must be served at the origin root for absolute imports. No .wei name has been registered or deployed for this demo.

The underlying app still contacts its existing RPC, relay, points and optional wallet services. A gateway can see connection metadata. Ethereum shows withdrawal and deposit amounts and addresses. Opting into points can associate the move with the connected account. The [privacy disclosure](source/privacy.html) explains these limits before note entry.

Before release, verify the actual gateway, module and WASM serving, origin policies, wallet connections, signatures, note discovery, relay behavior, recovery and settlement in a controlled environment. Browser sessions are scoped to the site origin.

## Tests

Use Node 20+, Chrome and Playwright with WebSocket routing support. Both local suites intercept network requests. The integration suite expects the review build above and simulates post-sign-in display states. It does not sign messages or send transactions.

```sh
npm install --no-save playwright
node source/check-demo.cjs
node source/check.cjs
```

The public walkthrough can also be tested using `node source/check-demo.cjs --live`.

## Credits

Based on [Tacit](https://github.com/z0r0z/tacit) and its [Starfish guide](https://tacit.finance/starfish/docs/how-it-works/). See the [upstream MIT license](LICENSE.txt) and [font notices](docs/assets/). The two-color illustration was generated for this demo.
