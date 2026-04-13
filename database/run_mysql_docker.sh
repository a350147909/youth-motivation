#!/bin/bash


docker run -d \
  --name mysql \
  -p 3306:3306 \
  -e MYSQL_ROOT_PASSWORD=root_strong7X89 \
  -e MYSQL_DATABASE=youth_motivation \
  -v mysql_data:/var/lib/mysql \
  mysql:8.1
