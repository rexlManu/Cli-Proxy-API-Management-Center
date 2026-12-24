# CLI Proxy panel, unsloppified

A management panel for [CLIProxyAPI](https://github.com/router-for-me/CLIProxyAPI) that shows what you came for and then gets out of the way.

Forked from [Manu's panel](https://github.com/rexlManu/Cli-Proxy-API-Management-Center). Manu's has more ads, more boxes and more font sizes. Mine has a cat. You decide.

![Dashboard with the weekly quota per account and recent requests](docs/images/dashboard.webp)

## Manu's vs. mine

| | Manu's | This one |
| --- | --- | --- |
| Sponsor ads and affiliate links | yes | none |
| Font sizes | 35 | 6 |
| Corner radii | 37 | square |
| Gradients | 54 | 1 |
| Source code | 108,000 lines | 91,700 lines |
| Built file | 4.2 MB | 3.3 MB |
| Cat | no | yes |

This is Manu's quota page. The accounts are somewhere below the charts:

![Manu's quota page, filled by large charts](docs/images/before-quota.webp)

And this is the same data here:

![The quota page, with every account and its limits at the top](docs/images/quota.webp)

All jokes aside: the quota history, forecasts, key limits and external proxies are Manu's work, and they are good. They just deserved a tidier home.

## What changed

- **Accounts first.** The quota page starts with what is left on each account and when it resets. The dashboard adds the total burn rate per hour. Forecasts come after that.
- **One "Accounts" page.** Adding, uploading and signing in start from the same place.
- **Keys at a glance.** Every key is one row with its accounts, limits and usage.
- **Settings without boxes.** All sections are visible, and the save bar says what you changed.
- **Quiet by default.** Rare and destructive actions are in a menu. Colour means something is wrong.
- **Motion with a reason.** The marker slides to the page you open, rows travel to their new place, and bars grow from their old value. All of it respects reduced motion.

![API keys with their accounts, limits and token use](docs/images/api-keys.webp)

The rules behind this are in [DESIGN.md](DESIGN.md). The screenshots use made-up accounts.

## Install

You need **Bun 1.4.3** and a CLIProxyAPI 8 server. Key limits, external proxies, quota history and `earliest-reset` routing need the [matching backend](https://github.com/kevin0xf/CLIProxyAPI).

```bash
bun install --frozen-lockfile
bun run build
```

Copy `dist/index.html` to the server's static directory as `management.html`, and turn off panel updates in the server's `config.yaml`. Otherwise the server can replace this panel:

```yaml
management:
  disable-auto-update-panel: true
```

Then open `/management.html` on your server and sign in with the management key. Treat that key like a password: it controls every account on the proxy.

## Develop

```bash
bun run dev      # http://localhost:5173
bun run verify   # tests, lint and build
```

Conventions are in [AGENTS.md](AGENTS.md), the product idea in [PRODUCT.md](PRODUCT.md).

## Credits

Built on the work of [router-for-me](https://github.com/router-for-me/Cli-Proxy-API-Management-Center) and [Manu](https://github.com/rexlManu/Cli-Proxy-API-Management-Center). MIT licensed, see [LICENSE](LICENSE). The typeface is [DM Sans](src/assets/fonts/OFL.txt) under the SIL Open Font License.
