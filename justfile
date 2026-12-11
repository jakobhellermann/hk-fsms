_default:
    @just --list

# index versions missing from static/data (--force: rebuild all), then pack
index *args:
	cargo run --release --quiet --manifest-path indexer/Cargo.toml -- {{args}}
	just pack-data

# pack static/data/<slug>/ → static/data/<slug>.tar.zst (solid archive, for git)
pack-data:
	#!/usr/bin/env bash
	set -euo pipefail
	for slug in hk ss; do
		if [ -d "static/data/$slug" ]; then
			start=$(date +%s)
			# Deterministic mtime
			find "static/data/$slug" -exec touch -t 200001010000 {} +
			# Compressing takes a minute; write beside the target and move it
			# into place so the committed archive is never half-written.
			tmp="static/data/.$slug.tar.zst.tmp"
			(cd static/data \
				&& find "$slug" -print0 | sort -z \
				| tar --numeric-owner --no-recursion -cf - --null -T - \
				| zstd --ultra -22 -q -o ".$slug.tar.zst.tmp" -f)
			mv "$tmp" "static/data/$slug.tar.zst"
			echo "packed $slug → $(du -h static/data/$slug.tar.zst | cut -f1) in $(($(date +%s) - start))s"
		fi
	done

# unpack committed data archives (for CI or fresh checkout)
unpack-data:
	bash scripts/unpack-data.sh

# render the OpenGraph icon (summary card): assets/og-icon.svg → static/og-icon.png (needs rsvg-convert)
og-icon:
	rsvg-convert assets/og-icon.svg -o static/og-icon.png
	@echo "wrote static/og-icon.png ($(du -h static/og-icon.png | cut -f1))"

# render per-favorite FSM state-graph OG images → static/og/graph-<hash>.png (needs unpacked data + rsvg-convert)
og-graphs:
	node scripts/gen-og-graphs.mjs

# dump all FSMs to pseudocode text files (requires unpacked data: just unpack-data)
dump-pseudo *args:
	cargo run --release --quiet --manifest-path indexer/Cargo.toml --bin dump-pseudo -- {{args}}

clean:
	rm -rf static/data
