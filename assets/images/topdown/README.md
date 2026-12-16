# Sprite nhân vật trên bản đồ

ImageGen tích hợp tạo sáu bộ sprite từ ảnh tham chiếu cùng tên trong [icons](../icons/). Mỗi PNG trong suốt có kích thước 288 × 288 px. Mỗi ô 96 × 96 px được căn theo đầu và chân nhân vật. Đường chân nằm ở y = 92 trong ô.

Ba hàng lần lượt là hướng xuống, phải và lên. Game lật hàng giữa khi đi trái. Cột giữa là dáng đứng, hai cột ngoài là hai nhịp bước. Khi bật giảm chuyển động, game giữ cột giữa theo hướng nhìn.

## Prompt đã dùng

Ghép phần mở đầu với mô tả tương ứng của từng nhân vật, xuống dòng rồi thêm phần chung bên dưới.

Create a transparent square pixel art sprite sheet for an original top-down 2D campus horror RPG. Input image is a reference for identity, outfit and colors only. Redraw this character as a small, full-body, 2.4 heads tall game sprite.

### [player.png](./player.png)

Player. Anonymous student, entirely featureless midnight navy shadow face with no eyes, smooth dark blue-black rounded short hair silhouette, just like the reference. Cream ivory short sleeved polo with cobalt collar, blue placket and sleeve bands, midnight blue slacks, dark blue shoes. No backpack.

### [wibu.png](./wibu.png)

Wibu. Male student with floppy bowl-cut jet-black hair, pale warm skin and tiny red smile, off-white short sleeve shirt, dark pants and shoes. Both arms holding a large cobalt and periwinkle blue rectangular handheld game console close to chest as in reference, only visible from front and side. No backpack.

### [changlinh.png](./changlinh.png)

Linh. Male student with side parted windswept black hair, distinctive rectangular black rim glasses with white reflective lenses, ivory-white short sleeve polo with bright royal blue collar and sleeve bands and tiny blue chest badge, dark blue slacks and shoes. No backpack.

### [trong.png](./trong.png)

Trong. Male student with short black bangs and striking narrow rectangular white reflective glasses. Dark charcoal indigo oversized hoodie with the pointy hood up around his head at all times, dark pants and indigo sneakers with pale soles. Cool blue-violet edge highlights on hood. No backpack.

### [toby.png](./toby.png)

Toby. Blond young adult explorer, brown wide brim cowboy hat with two round blue-lensed goggles strapped on top, brown duster coat over navy clothes, green gem on belt and brown boots. Holding an unfolded cyan map in both hands at chest level as in reference, visible only from front and side.

### [TheEscapedOne.png](./TheEscapedOne.png)

The Escaped One. Mysterious floating student with shaggy midnight hair obscuring eyes, small purple-black horns, dark high scarf and voluminous tattered inky black cloak, purple rim light. One pale skeletal leg, other shadow leg. Small curled gold tail. A vivid lilac spirit flame hovering at one hand, spectral violet claw on the other. Compact silhouette, matching the dark reference. Subtly drifting cloak and legs in step frames.

## Phần chung

EXACTLY NINE separate full figures of this same character, on an invisible 3 column x 3 row regular grid. Classic overhead JRPG 3/4 camera from above, showing the top of head and feet. Consistent scale, same outfit, same proportions. Each row is a walk cycle for ONE heading:

TOP ROW: all three FACE DOWN towards viewer (front view). Left foot forward / standing neutral feet together / right foot forward.

MIDDLE ROW: all three FACE SCREEN RIGHT (strict right profile, nose points right). Long stride / standing neutral / opposite leg stride.

BOTTOM ROW: all three FACE UP away from viewer (back of head and back only, no face). Left step / standing neutral / right step.

Clean hand-pixelled 32-bit RPG art, chunky stepped square pixel clusters readable at 40 pixels, crisp dark ink pixel outline with cool edge highlights, restrained cel shading, no soft gradients. Each figure centered in its own equal square cell with generous fully transparent gutter on all sides, 80 percent cell height, heels aligned within each row. No floor, no shadows, no circles, no text, no grid lines, no labels, no border, no scenery. Real clear transparent alpha background.
