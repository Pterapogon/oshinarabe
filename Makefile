.PHONY: init in up stop

up:
	sh scripts/start-local-https.sh

init:
	OSHINARABE_UID="$$(id -u)" OSHINARABE_GID="$$(id -g)" docker compose -f compose.setup.yaml run --build --rm mysql-setup
	$(MAKE) up

in: init

stop:
	docker compose -f compose.yaml -f compose.https.yaml down
