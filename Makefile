.PHONY: stop

stop:
	docker compose -f compose.yaml -f compose.https.yaml down
