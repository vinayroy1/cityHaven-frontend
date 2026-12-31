pipeline {
    agent any

    options {
        timeout(time: 60, unit: 'MINUTES')
        buildDiscarder(logRotator(numToKeepStr: '10'))
        disableConcurrentBuilds()
    }

    // "Build with Parameters" -> ROLLBACK: no build at all; the previous image goes live again in
    // about a minute (same zero-downtime swap and Cloudflare purge as a normal deploy).
    parameters {
        booleanParam(name: 'ROLLBACK', defaultValue: false, description: 'Skip the build and redeploy the previous image (awasio-frontend:previous)')
    }

    environment {
        APP_NAME     = "awasio-frontend"
        DOCKER_IMAGE = "awasio-frontend:latest"
        NETWORK_NAME = "awasio-frontend-net"
    }

    stages {
        stage('Validation') {
            steps {
                echo "🔍 [Validation] Validating environment and fetching latest commit from GitHub main..."
                checkout scm
                sh '''
                    echo "Git Commit: $(git rev-parse --short HEAD)"
                    echo "Git Branch: $(git rev-parse --abbrev-ref HEAD)"
                    docker info > /dev/null || (echo "Docker engine unreachable" && exit 1)
                    docker network inspect ${NETWORK_NAME} > /dev/null 2>&1 || docker network create ${NETWORK_NAME}
                    docker network connect ${NETWORK_NAME} awasio-backend 2>/dev/null || true
                    echo "Validation passed."
                '''
            }
        }

        stage('Build') {
            steps {
                echo "🔨 [Build] Compiling Next.js production Docker image..."
                sh '''
                    if [ "${ROLLBACK:-false}" = "true" ]; then
                        echo "⏪ ROLLBACK: redeploying awasio-frontend:previous, no build."
                        docker image inspect ${APP_NAME}:previous > /dev/null || { echo "❌ no ${APP_NAME}:previous image"; exit 1; }
                        # Keep the bad image as :rolled-back, so a second rollback does not bounce back to it.
                        docker tag ${DOCKER_IMAGE} ${APP_NAME}:rolled-back || true
                        docker tag ${APP_NAME}:previous ${DOCKER_IMAGE}
                        exit 0
                    fi
                    # Keep the currently deployed image as :previous for a one-step rollback.
                    docker image inspect ${DOCKER_IMAGE} > /dev/null 2>&1 && docker tag ${DOCKER_IMAGE} ${APP_NAME}:previous || true
                    # No --no-cache: the npm ci layer is keyed on package*.json, so packages are only
                    # reinstalled when they change (saves ~2 min per build); source changes always rebuild.
                    # --network host + 127.0.0.1:4000 (the backend's published port): pages prerendered during
                    # the build get real data. Inside the default build network "awasio-backend" does not
                    # resolve, every fetch failed quietly, and pages such as /agents went live empty until
                    # their first ISR refresh. The running containers still use http://awasio-backend:4000.
                    DOCKER_BUILDKIT=1 docker build \
                        --progress=plain \
                        --network host \
                        --build-arg NEXT_PUBLIC_API_URL=https://awasio.com/api \
                        --build-arg INTERNAL_API_URL=http://127.0.0.1:4000/api \
                        --label awasio.app=${APP_NAME} \
                        --label awasio.build=${BUILD_NUMBER} \
                        -t ${DOCKER_IMAGE} .
                '''
            }
        }

        stage('Build Validation') {
            steps {
                echo "🧪 [Build Validation] Verifying Docker image integrity..."
                sh '''
                    docker image inspect ${DOCKER_IMAGE} > /dev/null || exit 1
                    IMAGE_SIZE=$(docker images ${DOCKER_IMAGE} --format "{{.Size}}")
                    echo "Image size: ${IMAGE_SIZE}"
                    echo "Image verified successfully."
                '''
            }
        }

        stage('Deploy (zero downtime)') {
            steps {
                echo "🚀 [Deploy] Zero-downtime swap of ${APP_NAME} (standby :3001 covers :3000 while it is replaced)..."
                sh '''
                    set -eu
                    STANDBY="${APP_NAME}-standby"
                    ENV_OPT=""
                    if [ -f /opt/awasio/.env.frontend ]; then
                        ENV_OPT="--env-file /opt/awasio/.env.frontend"
                    fi

                    # Per-server sizing (optional /opt/awasio/frontend.conf, shell KEY=value). Without it: one
                    # replica at 1.5 CPU / 2 GB, as before. Replica 1 is ${APP_NAME} on :3000; replica N>1 is
                    # ${APP_NAME}-N on port 3000+N (N=2..10, so :3001 stays the standby's). nginx lists the same ports.
                    FRONTEND_REPLICAS=1
                    FRONTEND_CPUS=1.5
                    FRONTEND_MEMORY=2g
                    FRONTEND_NODE_HEAP_MB=""
                    FRONTEND_ROUTE_CACHE=768m
                    if [ -f /opt/awasio/frontend.conf ]; then . /opt/awasio/frontend.conf; fi
                    [ "$FRONTEND_REPLICAS" -ge 1 ] && [ "$FRONTEND_REPLICAS" -le 10 ] || { echo "FRONTEND_REPLICAS must be 1-10"; exit 1; }

                    replica_name() { if [ "$1" -eq 1 ]; then echo "${APP_NAME}"; else echo "${APP_NAME}-$1"; fi; }
                    replica_port() { if [ "$1" -eq 1 ]; then echo 3000; else echo $((3000 + $1)); fi; }

                    # FRONTEND_PEERS: every replica's internal URL; each one forwards ISR revalidations to the others.
                    PEERS=""
                    for n in $(seq 1 "$FRONTEND_REPLICAS"); do PEERS="${PEERS:+$PEERS,}http://$(replica_name "$n"):3000"; done
                    HEAP_OPT=""
                    if [ -n "$FRONTEND_NODE_HEAP_MB" ]; then HEAP_OPT="--max-old-space-size=$FRONTEND_NODE_HEAP_MB"; fi

                    # run_frontend <name> <host-port> <restart-policy>
                    # route-cache tmpfs: ISR page cache (rootfs is read-only). In memory on purpose, so every
                    # deploy starts empty and never serves pages rendered by the previous build.
                    run_frontend() {
                        docker rm -f "$1" > /dev/null 2>&1 || true
                        docker run -d \
                            --name "$1" \
                            --restart "$3" \
                            --read-only \
                            --tmpfs /tmp:rw,noexec,nosuid,size=64m \
                            --tmpfs /app/.next/cache:rw,noexec,nosuid,size=128m,uid=1001,gid=1001,mode=0770 \
                            --tmpfs /app/.next/server/route-cache:rw,noexec,nosuid,size=${FRONTEND_ROUTE_CACHE},uid=1001,gid=1001,mode=0770 \
                            --cap-drop ALL \
                            --security-opt no-new-privileges:true \
                            --memory ${FRONTEND_MEMORY} \
                            --cpus ${FRONTEND_CPUS} \
                            -p 127.0.0.1:"$2":3000 \
                            --network ${NETWORK_NAME} \
                            ${ENV_OPT} \
                            -e PORT=3000 \
                            -e FRONTEND_PEERS="$PEERS" \
                            -e NODE_OPTIONS="$HEAP_OPT" \
                            -e NEXT_PUBLIC_API_URL='https://awasio.com/api' \
                            -e INTERNAL_API_URL='http://awasio-backend:4000/api' \
                            ${DOCKER_IMAGE} > /dev/null
                        # Dual-network attachment so SSR always reaches awasio-backend
                        docker network connect awasio_awasio-net "$1" 2>/dev/null || true
                    }

                    # wait_healthy <name>: homepage 200 from inside the container, and the backend reachable.
                    wait_healthy() {
                        for i in $(seq 1 30); do
                            if docker exec "$1" node -e "require('http').get('http://127.0.0.1:3000', r => process.exit(r.statusCode === 200 ? 0 : 1)).on('error', () => process.exit(1))" > /dev/null 2>&1; then
                                docker exec "$1" wget -qO- --timeout=3 http://awasio-backend:4000/api/v1/health > /dev/null 2>&1 \
                                    || docker network connect awasio_awasio-net "$1" 2>/dev/null || true
                                echo "✅ $1 healthy (attempt ${i})"
                                return 0
                            fi
                            sleep 2
                        done
                        echo "❌ $1 did not become healthy"
                        docker logs --tail 30 "$1" || true
                        return 1
                    }

                    docker network connect ${NETWORK_NAME} awasio-backend 2>/dev/null || true

                    # 0. Keep every build's hashed JS/CSS on the host (nginx serves /_next/static from here,
                    #    falling back to the container). HTML cached by Cloudflare/browsers before this deploy
                    #    still references the previous build's chunks; without them the page crashes with
                    #    ChunkLoadError. Files older than 14 days are dropped.
                    STATIC_ROOT=/opt/awasio/next-static-root/_next/static
                    mkdir -p "$STATIC_ROOT"
                    CID=$(docker create ${DOCKER_IMAGE})
                    docker cp "$CID":/app/.next/static/. "$STATIC_ROOT"/
                    docker rm "$CID" > /dev/null
                    chmod -R a+rX /opt/awasio/next-static-root
                    find "$STATIC_ROOT" -type f -mtime +14 -delete || true

                    # 1. New version on the standby port. If it is unhealthy, abort: the old container keeps serving.
                    run_frontend "$STANDBY" 3001 no
                    if ! wait_healthy "$STANDBY"; then
                        docker rm -f "$STANDBY" > /dev/null 2>&1 || true
                        exit 1
                    fi

                    # 2. Replace the replicas one at a time. While one restarts, nginx sends its traffic to the
                    #    others (or to the standby on :3001 when there is only one replica).
                    for n in $(seq 1 "$FRONTEND_REPLICAS"); do
                        NAME=$(replica_name "$n")
                        docker stop -t 20 "$NAME" > /dev/null 2>&1 || true
                        docker rm "$NAME" > /dev/null 2>&1 || true
                        run_frontend "$NAME" "$(replica_port "$n")" always
                        if ! wait_healthy "$NAME"; then
                            echo "⚠️ ${NAME} unhealthy; leaving ${STANDBY} on :3001 serving traffic."
                            exit 1
                        fi
                    done

                    # 3. Drop replicas beyond FRONTEND_REPLICAS (after scaling down), then the standby.
                    for n in $(seq $((FRONTEND_REPLICAS + 1)) 10); do
                        docker rm -f "$(replica_name "$n")" > /dev/null 2>&1 || true
                    done
                    sleep 3   # let nginx route back to the replicas before the standby goes away
                    docker stop -t 20 "$STANDBY" > /dev/null 2>&1 || true
                    docker rm "$STANDBY" > /dev/null 2>&1 || true
                    docker logs --tail 10 ${APP_NAME}
                '''
            }
        }

        stage('Purge Cloudflare') {
            steps {
                echo "🧽 [Purge] Clearing Cloudflare's edge cache so no page from the previous build is served..."
                // CLOUDFLARE_ZONE_ID and CLOUDFLARE_PURGE_TOKEN (Zone → Cache Purge) come from /opt/awasio/.env.frontend.
                // Non-fatal: the deploy is already live, and edge copies expire on their own (5 min; 1 day for the
                // "list with Awasio" pages, so a failed purge is worth re-running by hand).
                sh '''
                    set +x
                    ENV_FILE=/opt/awasio/.env.frontend
                    val() { grep -E "^$1=" "$ENV_FILE" 2>/dev/null | tail -1 | cut -d= -f2- | tr -d '"'"'"'\\r'; }
                    CF_ZONE_ID=$(val CLOUDFLARE_ZONE_ID)
                    CF_API_TOKEN=$(val CLOUDFLARE_PURGE_TOKEN)
                    if [ -z "$CF_ZONE_ID" ] || [ -z "$CF_API_TOKEN" ]; then
                        echo "⚠️ CLOUDFLARE_ZONE_ID / CLOUDFLARE_PURGE_TOKEN missing in $ENV_FILE; skipping purge."
                        exit 0
                    fi
                    RESULT=$(curl -s -X POST "https://api.cloudflare.com/client/v4/zones/${CF_ZONE_ID}/purge_cache" \
                        -H "Authorization: Bearer ${CF_API_TOKEN}" \
                        -H "Content-Type: application/json" \
                        --data '{"purge_everything":true}' || true)
                    if echo "$RESULT" | grep -q '"success":true'; then
                        echo "✅ Cloudflare cache purged."
                    else
                        echo "⚠️ Cloudflare purge failed: $RESULT"
                    fi
                '''
            }
        }

        stage('Cleanup') {
            steps {
                echo "🧹 [Cleanup] Removing old frontend images and build cache (keeping :latest and :previous)..."
                sh '''
                    docker container prune -f --filter "label=awasio.app=${APP_NAME}" > /dev/null || true
                    docker images ${APP_NAME} --format '{{.Repository}}:{{.Tag}}' \
                        | grep -vE ':(latest|previous)$' | xargs -r docker rmi > /dev/null 2>&1 || true
                    docker image prune -f > /dev/null || true
                    docker builder prune -f --filter "until=24h" > /dev/null || true
                    docker images ${APP_NAME} --format 'kept: {{.Tag}} {{.Size}}'
                    df -h / | tail -1
                '''
            }
        }
    }

    post {
        success {
            echo "🎉 Frontend deployment from GitHub main succeeded!"
        }
        failure {
            echo "❌ Frontend deployment failed! Check Jenkins console log."
        }
    }
}
