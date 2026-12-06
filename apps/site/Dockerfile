FROM nginx:1.27-alpine
COPY apps/site/nginx.conf /etc/nginx/conf.d/default.conf
COPY apps/site/dist /usr/share/nginx/html
EXPOSE 80
