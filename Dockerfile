# The website and the staff admin, served by nginx, which also passes /api on to the backend server.
# Settings (App Platform → the app → Settings → Environment variables): API_ORIGIN, PROXY_SECRET, ROBOTS.
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json yarn.lock ./
RUN yarn install --frozen-lockfile
COPY . .
RUN yarn build

FROM nginx:1.28-alpine
# "noindex" keeps a test site out of Google; set it to "all" for the real site.
ENV ROBOTS=noindex
# Only these are filled in below; nginx's own $variables are left alone.
ENV NGINX_ENVSUBST_FILTER="^(API_ORIGIN|PROXY_SECRET|ROBOTS)$"
COPY deploy/nginx.conf.template /etc/nginx/templates/default.conf.template
COPY deploy/check-settings.sh /docker-entrypoint.d/05-check-settings.sh
RUN chmod +x /docker-entrypoint.d/05-check-settings.sh
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 8080
