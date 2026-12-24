# CLI Proxy panel, unsloppified

[Manu's panel](https://github.com/rexlManu/Cli-Proxy-API-Management-Center) for [CLIProxyAPI](https://github.com/router-for-me/CLIProxyAPI), but good.

![Dashboard with the weekly quota per account and recent requests](docs/images/dashboard.webp)

## Dear Manu

| | Yours | Mine |
| --- | --- | --- |
| Ads | yes, and they aren't even your sponsors | none |
| Font sizes | 35 | 6 |
| Corner radii | 37. Pick one. | square |
| Gradients | 54 | 1 |
| Code | 108,000 lines | 91,700 lines |
| Built file | 4.2 MB | 3.3 MB |
| Cat | no | [yes](docs/images/login.webp) |

Same five accounts, same screen. Yours shows none of them until you scroll:

| Yours | Mine |
| --- | --- |
| ![Manu's quota page, filled by large charts](docs/images/before-quota.webp) | ![This quota page, with every account and its limits at the top](docs/images/quota.webp) |

You did build the quota history, forecasts, key limits and external proxies, and they're good. Your README doesn't mention a single one. You're welcome.

## Install

You need **Bun 1.4.3** and [my backend](https://github.com/kevin0xf/CLIProxyAPI). The original CLIProxyAPI 8 works too, but without the features above.

```bash
bun install --frozen-lockfile
bun run build
```

Copy `dist/index.html` to the server's static directory as `management.html`. Then turn off panel updates in `config.yaml`, or the server can replace it:

```yaml
management:
  disable-auto-update-panel: true
```

Open `/management.html` and sign in with the management key. Keep that key secret: it controls every account on the proxy.

## Develop

`bun run dev` starts the panel, `bun run verify` runs the tests, lint and build. The design rules are in [DESIGN.md](DESIGN.md), the code conventions in [AGENTS.md](AGENTS.md).

## Credits

[router-for-me](https://github.com/router-for-me/Cli-Proxy-API-Management-Center) and, fine, [Manu](https://github.com/rexlManu/Cli-Proxy-API-Management-Center). [MIT licensed](LICENSE). The typeface is DM Sans, under the [Open Font License](src/assets/fonts/OFL.txt). The accounts in the screenshots are made up.
