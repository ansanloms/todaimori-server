# syntax=docker/dockerfile:1

# Node の版。正本は .node-version で、既定値は置かない (渡し忘れると build が失敗する)。
# 手元で build するときは docker build --build-arg NODE_VERSION="$(cat .node-version)" . とする。
# docker.yml は .node-version を読んで build-arg で渡す。
ARG NODE_VERSION
FROM docker.io/node:${NODE_VERSION}-trixie-slim

# bubblewrap: CLAUDE_CODE_SUBPROCESS_ENV_SCRUB=1 のとき、Claude Code が子 process (Bash・hook・stdio MCP) を
# 別の user・PID namespace で動かし、認証情報を環境から除くのに使う。
# ca-certificates: curl / Agent SDK 同梱バイナリの TLS 検証。
# curl: workspace の skill が REST API を叩く手段。
# git: Claude Code が使う。
# jq: workspace の skill が REST API 応答を整形する手段。
# tini: PID 1 の init。Claude Code の子 process や Bash の背景 process の孤児を回収し、zombie を溜めない。
# tzdata: TZ を解決するため。TZ は実行時に環境変数で渡す。
# Docker の既定の seccomp の下では bwrap が namespace を作れない。使うには、既定のプロファイルに
# unshare・clone・mount・umount2・pivot_root を許可として足した seccomp プロファイルを、実行時に
# security_opt で渡す (配備側の責務)。
# socat は入れていない。Claude Code の sandbox のネットワーク隔離は使えない。
# apt のパッケージの版は固定しない (hadolint DL3008)。Debian のミラーは古い版を消すので、版を固定すると
# build が壊れる。base image の trixie の範囲で上がることを許す。
# hadolint ignore=DL3008
RUN <<EOF
	set -e
	apt-get update
	apt-get install -y --no-install-recommends bubblewrap ca-certificates curl git jq tini tzdata
	apt-get clean
	rm -rf /var/lib/apt/lists/*
EOF

# ベースイメージの node ユーザ (uid・gid 1000) を todaimori に改名する。ホームは /home/todaimori になる。
# uid・gid は 1000 のまま保つ。ホスト側の mount の所有者と、同じディレクトリを書く client の uid に合わせるため。
RUN <<EOF
	set -e
	groupmod --new-name todaimori node
	usermod --login todaimori --home /home/todaimori --move-home node
EOF

# /data は実行時データの置き場。永続化したい場合は、ここにホストのディレクトリか volume を mount する。
# ホスト側のディレクトリは、uid 1000 が書ける状態にしておく。
RUN <<EOF
	set -e
	mkdir -p /data
	chown 1000:1000 /data
EOF

# /app 配下は root 所有のままにする。実行時の uid 1000 (AI のツールと同じ) から書き換えさせないため。
WORKDIR /app

# 依存の層を cache に乗せるため、src より先に依存の定義だけを置く。
COPY package.json package-lock.json .npmrc ./

# --omit=dev を付けない。実行時依存がすべて devDependencies にある (todaimori-server の commit b7c215b)。
# npm の cache は層に残さない。
RUN <<EOF
	set -e
	npm ci
	npm cache clean --force
EOF

COPY src ./src

# NODE_ENV は設定しない。server は process.env を Claude の子 process に渡すので、
# production にすると、AI が実行する npm install から dev 依存が落ちる。
# server の src は NODE_ENV を読まない。
# HOST=0.0.0.0 は、他のコンテナから繋ぐのに要る。API に認証は無い。
# ホストへポートを公開しない。公開する場合は 127.0.0.1 に bind する (例: 127.0.0.1:3000:3000)。
ENV HOST=0.0.0.0 PORT=3000 TODAIMORI_DATA_DIR=/data

# todaimori ユーザ (uid・gid 1000)。hadolint DL3066 のため数値で指定する。
USER 1000:1000

# tini を PID 1 にし、SIGTERM を node に届ける。npm を介さず node を直接起動する。
ENTRYPOINT ["tini", "--"]
CMD ["node", "src/main.ts"]
