# 開発と実機確認のための箱。本番の実行環境ではない。
# .node-version の 26 に揃える。glibc の image なので、SDK が platform ごとに持つ binary のうち glibc 向けのものが入る。
FROM docker.io/node:26-bookworm-slim

# ca-certificates: npm と SDK 同梱 binary の TLS 検証。
# git: docs/api の github: 指定の依存を npm ci が取るため。
# curl: container の中から API を確かめるため。
RUN apt-get update \
  && apt-get install -y --no-install-recommends ca-certificates git curl \
  && rm -rf /var/lib/apt/lists/*

# 状態の置き場。実際は devcontainer.json の mounts で host の directory を bind する。
RUN mkdir -p /data && chown node:node /data

USER node
