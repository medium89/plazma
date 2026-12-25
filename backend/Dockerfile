FROM php:8.4-cli
RUN docker-php-ext-install pdo_mysql
WORKDIR /app
COPY backend/public ./public
COPY backend/src ./src
COPY public/materials/invoice-demo.pdf ./materials/invoice-demo.pdf
USER www-data
EXPOSE 8000
CMD ["php","-S","0.0.0.0:8000","-t","public","public/index.php"]
