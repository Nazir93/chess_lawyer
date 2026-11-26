FROM nginx:1.27-alpine
COPY apps/admin/nginx.conf /etc/nginx/conf.d/default.conf
COPY apps/admin/dist /usr/share/nginx/html
EXPOSE 80
