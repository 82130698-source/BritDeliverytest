-- BritDelivery complete MySQL/MariaDB database for XAMPP
-- Import this ONE file into phpMyAdmin. It creates and seeds the database.
CREATE DATABASE IF NOT EXISTS `britdelivery` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE `britdelivery`;
SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS=0;

CREATE TABLE IF NOT EXISTS users (id BIGINT UNSIGNED PRIMARY KEY,name VARCHAR(160) NOT NULL,email VARCHAR(254) NOT NULL UNIQUE,password VARCHAR(255) NOT NULL,role ENUM('customer','driver','admin') NOT NULL,phone VARCHAR(40) NOT NULL DEFAULT '',created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS customers (user_id BIGINT UNSIGNED PRIMARY KEY,address VARCHAR(500) NOT NULL DEFAULT '',CONSTRAINT fk_customers_user FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS admins (user_id BIGINT UNSIGNED PRIMARY KEY,CONSTRAINT fk_admins_user FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS drivers (id BIGINT UNSIGNED PRIMARY KEY,user_id BIGINT UNSIGNED NOT NULL UNIQUE,rating DECIMAL(3,2) NOT NULL DEFAULT 5,status ENUM('available','busy','offline') NOT NULL DEFAULT 'available',latitude DECIMAL(10,7),longitude DECIMAL(10,7),location_updated_at BIGINT,CONSTRAINT fk_drivers_user FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE CASCADE) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS store_types (id INT UNSIGNED PRIMARY KEY,name VARCHAR(80) NOT NULL UNIQUE) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS stores (id BIGINT UNSIGNED PRIMARY KEY,type_id INT UNSIGNED NOT NULL,name VARCHAR(160) NOT NULL,phone VARCHAR(40) NOT NULL DEFAULT '',position VARCHAR(255) NOT NULL DEFAULT '',latitude DECIMAL(10,7),longitude DECIMAL(10,7),rating DECIMAL(3,2) NOT NULL DEFAULT 5,delivery_minutes VARCHAR(40) NOT NULL DEFAULT '',delivery_fee DECIMAL(10,2) NOT NULL DEFAULT 0,color CHAR(7) NOT NULL DEFAULT '',CONSTRAINT fk_stores_type FOREIGN KEY(type_id) REFERENCES store_types(id)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS categories (id VARCHAR(80) PRIMARY KEY,name VARCHAR(120) NOT NULL,icon VARCHAR(20) NOT NULL DEFAULT '') ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS products (id BIGINT UNSIGNED PRIMARY KEY,category_id VARCHAR(80) NOT NULL,name VARCHAR(180) NOT NULL,emoji VARCHAR(20) NOT NULL DEFAULT '',alternative_product_id BIGINT UNSIGNED NULL,CONSTRAINT fk_products_category FOREIGN KEY(category_id) REFERENCES categories(id),CONSTRAINT fk_products_alternative FOREIGN KEY(alternative_product_id) REFERENCES products(id) ON DELETE SET NULL) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS store_inventory (store_id BIGINT UNSIGNED NOT NULL,product_id BIGINT UNSIGNED NOT NULL,price DECIMAL(10,2) NOT NULL,stock INT UNSIGNED NOT NULL DEFAULT 0,in_stock BOOLEAN NOT NULL DEFAULT TRUE,PRIMARY KEY(store_id,product_id),CONSTRAINT fk_inventory_store FOREIGN KEY(store_id) REFERENCES stores(id) ON DELETE CASCADE,CONSTRAINT fk_inventory_product FOREIGN KEY(product_id) REFERENCES products(id) ON DELETE CASCADE) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS carts (id BIGINT UNSIGNED PRIMARY KEY,customer_id BIGINT UNSIGNED NOT NULL,channel VARCHAR(40) NOT NULL DEFAULT 'web',updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,CONSTRAINT fk_carts_customer FOREIGN KEY(customer_id) REFERENCES customers(user_id) ON DELETE CASCADE) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS cart_items (cart_id BIGINT UNSIGNED NOT NULL,store_id BIGINT UNSIGNED NOT NULL,product_id BIGINT UNSIGNED NOT NULL,quantity INT UNSIGNED NOT NULL,PRIMARY KEY(cart_id,store_id,product_id),CONSTRAINT fk_cart_items_cart FOREIGN KEY(cart_id) REFERENCES carts(id) ON DELETE CASCADE,CONSTRAINT fk_cart_items_inventory FOREIGN KEY(store_id,product_id) REFERENCES store_inventory(store_id,product_id)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS orders (id BIGINT UNSIGNED PRIMARY KEY,customer_id BIGINT UNSIGNED NOT NULL,driver_id BIGINT UNSIGNED NULL,status ENUM('waiting','on_the_way','delivered','cancelled') NOT NULL,payment_method VARCHAR(40) NOT NULL DEFAULT 'cash',delivery_address VARCHAR(500) NOT NULL DEFAULT '',subtotal DECIMAL(10,2) NOT NULL DEFAULT 0,fees DECIMAL(10,2) NOT NULL DEFAULT 0,discount DECIMAL(10,2) NOT NULL DEFAULT 0,total DECIMAL(10,2) NOT NULL DEFAULT 0,created_at BIGINT NOT NULL,eta_minutes INT NULL,delivered_at BIGINT NULL,driver_confirm BOOLEAN NOT NULL DEFAULT FALSE,customer_confirm BOOLEAN NOT NULL DEFAULT FALSE,driver_payout DECIMAL(10,2) NOT NULL DEFAULT 0,rated_by BIGINT UNSIGNED NULL,extra_json JSON NOT NULL,CONSTRAINT fk_orders_customer FOREIGN KEY(customer_id) REFERENCES customers(user_id),CONSTRAINT fk_orders_driver FOREIGN KEY(driver_id) REFERENCES drivers(id) ON DELETE SET NULL,CONSTRAINT fk_orders_rater FOREIGN KEY(rated_by) REFERENCES users(id) ON DELETE SET NULL,KEY idx_orders_customer_created(customer_id,created_at),KEY idx_orders_driver_status(driver_id,status)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS order_items (id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,order_id BIGINT UNSIGNED NOT NULL,store_id BIGINT UNSIGNED NOT NULL,product_id BIGINT UNSIGNED NULL,product_name VARCHAR(180) NOT NULL,quantity INT UNSIGNED NOT NULL,unit_price DECIMAL(10,2) NOT NULL,CONSTRAINT fk_order_items_order FOREIGN KEY(order_id) REFERENCES orders(id) ON DELETE CASCADE,CONSTRAINT fk_order_items_store FOREIGN KEY(store_id) REFERENCES stores(id),CONSTRAINT fk_order_items_product FOREIGN KEY(product_id) REFERENCES products(id) ON DELETE SET NULL,KEY idx_order_items_order(order_id)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS ratings (id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,order_id BIGINT UNSIGNED NOT NULL UNIQUE,rater_id BIGINT UNSIGNED NOT NULL,stars TINYINT UNSIGNED NOT NULL,comment VARCHAR(1000) NOT NULL DEFAULT '',created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,CONSTRAINT fk_ratings_order FOREIGN KEY(order_id) REFERENCES orders(id) ON DELETE CASCADE,CONSTRAINT fk_ratings_rater FOREIGN KEY(rater_id) REFERENCES users(id)) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS assistant_knowledge (id BIGINT UNSIGNED PRIMARY KEY,question VARCHAR(500) NOT NULL,keywords TEXT NOT NULL,answer LONGTEXT NOT NULL,updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS app_settings (`key` VARCHAR(100) PRIMARY KEY,value_json JSON NOT NULL) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT IGNORE INTO `store_types` (`id`,`name`) VALUES
(1,'supermarket'),
(2,'restaurant'),
(3,'bakery'),
(4,'electronics'),
(5,'clothing'),
(6,'fruit');
INSERT IGNORE INTO `categories` (`id`,`name`,`icon`) VALUES
('Cleaning','Cleaning','🧴'),
('Pantry','Pantry','🍝'),
('Drinks','Drinks','🥤'),
('Dairy','Dairy','🥛'),
('Meals','Meals','🍔'),
('Bakery','Bakery','🥐'),
('Fruit','Fruit','🍎'),
('Electronics','Electronics','🎧'),
('Clothing','Clothing','👕');
-- Demo accounts are for local testing only.
INSERT  INTO `users` (`id`,`name`,`email`,`password`,`role`,`phone`) VALUES
(1,'Admin','admin@brit.test','admin123','admin',''),
(2,'Ali','ali@brit.test','driver123','driver',''),
(3,'Mhmd','mhd@brit.test','driver123','driver',''),
(4,'Sami','sami@brit.test','driver123','driver',''),
(5,'Customer','customer@brit.test','customer123','customer','');
INSERT  INTO `customers` (`user_id`,`address`) VALUES
(5,'Brital, Baalbek');
INSERT  INTO `admins` (`user_id`) VALUES
(1);
INSERT  INTO `drivers` (`id`,`user_id`,`rating`,`status`,`latitude`,`longitude`,`location_updated_at`) VALUES
(1,2,4.8,'busy',34.012,36.22,NULL),
(2,3,4.4,'available',33.995,36.23,NULL),
(3,4,4.6,'available',34.02,36.21,NULL);
INSERT  INTO `stores` (`id`,`type_id`,`name`,`phone`,`position`,`latitude`,`longitude`,`rating`,`delivery_minutes`,`delivery_fee`,`color`) VALUES
(1,1,'Brital Market','','',34.009,36.215,4.7,'20-30 min',2,'#0F5C41'),
(2,1,'Baalbek Mart','','',34.001,36.218,4.5,'30-40 min',2,'#2E6F8E'),
(3,2,'Sultan Grill','','',34.007,36.205,4.8,'25-35 min',2,'#9B2D3F'),
(4,3,'Fern Bakery','','',34.003,36.2,4.6,'15-25 min',2,'#7A5C1E');
INSERT  INTO `products` (`id`,`category_id`,`name`,`emoji`,`alternative_product_id`) VALUES
(1,'Cleaning','Dish soap','🧼',NULL),
(2,'Cleaning','Floor cleaner','🧹',NULL),
(3,'Cleaning','Laundry powder','🪣',NULL),
(4,'Cleaning','Laundry liquid','🧴',NULL),
(5,'Pantry','Rice 2 kg','🍚',NULL),
(6,'Pantry','Olive oil 1 L','🫒',NULL),
(7,'Pantry','Pasta','🍝',NULL),
(8,'Drinks','Orange juice','🍊',NULL),
(9,'Drinks','Water 6 pack','💧',NULL),
(10,'Dairy','Milk 1 L','🥛',NULL),
(11,'Dairy','Labneh','🧈',NULL),
(12,'Dairy','White cheese','🧀',NULL),
(13,'Meals','Chicken shawarma','🌯',NULL),
(14,'Meals','Beef burger','🍔',NULL),
(15,'Meals','Mixed grill','🍖',NULL),
(16,'Bakery','Zaatar manousheh','🫓',NULL),
(17,'Bakery','Croissant','🥐',NULL),
(18,'Bakery','Arabic bread','🍞',NULL);
UPDATE products SET alternative_product_id=4 WHERE id=3;
UPDATE products SET alternative_product_id=11 WHERE id=12;
INSERT  INTO `store_inventory` (`store_id`,`product_id`,`price`,`stock`,`in_stock`) VALUES
(1,1,2.5,100,1),
(2,1,2.2,100,1),
(1,2,4,100,1),
(2,2,4.5,100,1),
(1,3,6.8,0,0),
(2,3,6.2,0,0),
(1,4,7.4,100,1),
(2,4,7.9,100,1),
(1,5,3.9,100,1),
(2,5,3.6,100,1),
(1,6,9.5,100,1),
(2,6,10,100,1),
(1,7,1.4,100,1),
(2,7,1.6,100,1),
(1,8,2.2,100,1),
(2,8,2,100,1),
(1,9,2.8,100,1),
(2,9,3,100,1),
(1,10,1.8,100,1),
(2,10,1.7,100,1),
(1,11,3.2,100,1),
(2,11,3.5,100,1),
(1,12,5.5,0,0),
(2,12,5.1,0,0),
(3,13,4.5,100,1),
(3,14,6,100,1),
(3,15,12,100,1),
(4,16,1.5,100,1),
(4,17,1.2,100,1),
(4,18,0.8,100,1),
(1,18,1,100,1),
(2,18,0.9,100,1);
INSERT  INTO `orders` (`id`,`customer_id`,`driver_id`,`status`,`payment_method`,`delivery_address`,`subtotal`,`fees`,`discount`,`total`,`created_at`,`eta_minutes`,`delivered_at`,`driver_confirm`,`customer_confirm`,`driver_payout`,`rated_by`,`extra_json`) VALUES
(101,5,1,'on_the_way','cash','Brital, Baalbek',5.9,4,0,9.9,1796734048892,12,NULL,0,0,0,NULL,'{"storeId":1}'),
(102,5,2,'delivered','cash','Brital, Baalbek',6.8,4,0,10.8,1796476348892,0,1796562748892,1,1,2,5,'{"storeId":2}');
INSERT  INTO `order_items` (`order_id`,`store_id`,`product_id`,`product_name`,`quantity`,`unit_price`) VALUES
(101,1,1,'Dish soap',1,2.5),
(101,2,10,'Milk 1 L',2,1.7),
(102,4,17,'Croissant',3,1.2),
(102,2,7,'Pasta',2,1.6);
INSERT  INTO `ratings` (`id`,`order_id`,`rater_id`,`stars`,`comment`) VALUES
(1,102,5,5,'Fast and friendly delivery');
INSERT  INTO `carts` (`id`,`customer_id`,`channel`) VALUES
(5,5,'web');
INSERT  INTO `cart_items` (`cart_id`,`store_id`,`product_id`,`quantity`) VALUES
(5,1,8,1),
(5,2,6,1);
INSERT  INTO `assistant_knowledge` (`id`,`question`,`keywords`,`answer`) VALUES
(1,'Can I choose a different market for a product?','choose another market, change store, select market, choose store','Yes. Select any in-stock market price on a product card before adding it to your cart. The selected store and price will be shown in your cart.'),
(2,'Can I choose a different market for a product? (Arabic)','اختيار متجر آخر, تغيير المتجر, اختيار سوق, سعر متجر آخر','نعم. اختر سعر أي متجر تتوفر فيه السلعة قبل إضافتها إلى السلة. سيظهر المتجر والسعر الذي اخترته في سلتك.'),
(3,'How do I ask the assistant to build a cart?','build a cart, add items by chat, order by chat, make a basket','Tell me the products or categories you need. You can include a budget, for example: cleaning supplies under $10.'),
(4,'How do I ask the assistant to build a cart? (Arabic)','إنشاء سلة, إضافة منتجات بالمحادثة, اطلب بالمحادثة','أخبرني بالمنتجات أو الفئات التي تحتاجها. يمكنك ذكر ميزانيتك أيضاً، مثلاً: مواد تنظيف بأقل من 10 دولارات.'),
(5,'What happens if a product is out of stock?','out of stock, unavailable product, missing product','Unavailable products are marked in the catalog. If an alternative is configured, the assistant will suggest it.'),
(6,'What happens if a product is out of stock? (Arabic)','غير متوفر, نفد المخزون, منتج مفقود','تظهر المنتجات غير المتوفرة بوضوح في القائمة. إذا كان هناك بديل محدد، سيقترحه المساعد.'),
(7,'Can one order include products from more than one store?','multiple stores, different stores, several shops, more than one store','Yes. Add products from different stores to your cart. A delivery fee is added for each store included in the order.'),
(8,'هل يمكن أن يحتوي الطلب على منتجات من أكثر من متجر؟','أكثر من متجر, عدة متاجر, متاجر مختلفة, أكثر من سوق','نعم. أضف منتجات من متاجر مختلفة إلى السلة. تُضاف رسوم توصيل لكل متجر ضمن الطلب.'),
(9,'How can I track my delivery?','track order, delivery status, eta, driver location, where is my order','Open Orders to see the order status, the assigned driver, and the estimated delivery time when available.'),
(10,'كيف أتابع التوصيل؟','تتبع الطلب, حالة الطلب, وقت الوصول, موقع السائق, أين طلبي','افتح صفحة الطلبات لمشاهدة حالة الطلب والسائق المعيّن ووقت الوصول المتوقع عند توفره.'),
(11,'How is the delivery fee calculated?','delivery fee, delivery fees, store fee, shipping cost','The delivery fee is calculated for each store in your cart. The fee for each store is shown in the cart before you place the order.'),
(12,'كيف تُحسب رسوم التوصيل؟','رسوم التوصيل, أجرة التوصيل, رسوم المتجر','تُحسب رسوم التوصيل لكل متجر في سلتك. تظهر الرسوم في السلة قبل تأكيد الطلب.');
INSERT  INTO `app_settings` (`key`,`value_json`) VALUES
('dispatchMode','"auto"'),
('deliveryFeePerStore','2'),
('driverPayoutPerOrder','2'),
('minimumOrderAmount','0'),
('customerPosition','{"lat":33.9965,"lng":36.2065}'),
('app_metadata','{"sessionId":null,"nextOrderId":103,"dispatchMode":"auto","customerPos":{"lat":33.9965,"lng":36.2065},"assistantKnowledge":[],"settings":{"deliveryFeePerStore":2,"driverPayoutPerOrder":2,"minimumOrderAmount":0},"categories":[{"id":"Cleaning","icon":"🧴"},{"id":"Pantry","icon":"🍝"},{"id":"Drinks","icon":"🥤"},{"id":"Dairy","icon":"🥛"},{"id":"Meals","icon":"🍔"},{"id":"Bakery","icon":"🥐"},{"id":"Fruit","icon":"🍎"},{"id":"Electronics","icon":"🎧"},{"id":"Clothing","icon":"👕"}]}'),
('database_initialized','true');
SET FOREIGN_KEY_CHECKS=1;
