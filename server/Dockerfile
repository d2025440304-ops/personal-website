# syntax=docker/dockerfile:1
# 生产镜像：静态编译 Go API，运行在无 shell 的 distroless nonroot 镜像中。
# migrations 与 seed 通过 go:embed 打进二进制，镜像里不需要额外文件。

FROM --platform=$BUILDPLATFORM golang:1.27-alpine AS build
WORKDIR /src
COPY go.mod go.sum ./
RUN go mod download
COPY . .
ARG TARGETOS=linux
ARG TARGETARCH=amd64
# nodynamic：WebP 只用纯 Go 转译实现，不在运行时去 dlopen 系统 libwebp，行为可复现。
RUN CGO_ENABLED=0 GOOS=$TARGETOS GOARCH=$TARGETARCH \
    go build -tags nodynamic -trimpath -ldflags="-s -w" -o /out/api ./cmd/api

FROM gcr.io/distroless/static-debian12:nonroot
COPY --from=build /out/api /app/api
ENV APP_ENV=production \
    APP_SECURE_COOKIES=true \
    APP_TRUST_PROXY_HEADERS=true \
    MEDIA_BACKEND=s3
USER nonroot:nonroot
EXPOSE 8080
ENTRYPOINT ["/app/api"]
CMD ["serve"]
