// Scene setup
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1000);
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.2;
document.getElementById('container').appendChild(renderer.domElement);

// Camera controls
let isDragging = false;
let previousMousePosition = { x: 0, y: 0 };
let cameraAngle = 0;
let cameraHeight = 10;

// Touch controls
let touchStartDistance = 0;
let touchStartAngle = 0;
let isTwoFingerTouch = false;
let lastTouchTime = 0;

// Game state
let selectedPiece = null;
let currentTurn = 'solar'; // 'solar' or 'glacial'
const boardState = [];
const pieces = [];

// Raycaster for mouse interaction
const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2();

// Create nebula background
function createNebula() {
    const geometry = new THREE.SphereGeometry(100, 32, 32);
    const material = new THREE.ShaderMaterial({
        uniforms: {
            time: { value: 0 }
        },
        vertexShader: `
            varying vec2 vUv;
            void main() {
                vUv = uv;
                gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
            }
        `,
        fragmentShader: `
            uniform float time;
            varying vec2 vUv;
            void main() {
                vec2 p = vUv * 2.0 - 1.0;
                float a = atan(p.y, p.x);
                float r = length(p);
                float wave = sin(r * 10.0 - time) * 0.5 + 0.5;
                vec3 color1 = vec3(0.4, 0.0, 0.6); // violet
                vec3 color2 = vec3(0.0, 0.8, 0.8); // teal
                vec3 color3 = vec3(1.0, 0.4, 0.0); // orange
                vec3 color = mix(color1, color2, wave);
                color = mix(color, color3, sin(a * 3.0 + time) * 0.5 + 0.5);
                gl_FragColor = vec4(color * 0.3, 1.0);
            }
        `,
        side: THREE.BackSide
    });
    const nebula = new THREE.Mesh(geometry, material);
    scene.add(nebula);
    return nebula;
}

const nebula = createNebula();

// Create floating particles
function createParticles() {
    const geometry = new THREE.BufferGeometry();
    const vertices = [];
    for (let i = 0; i < 1000; i++) {
        vertices.push(
            Math.random() * 60 - 30,
            Math.random() * 60 - 30,
            Math.random() * 60 - 30
        );
    }
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    const material = new THREE.PointsMaterial({
        color: 0x00ffff,
        size: 0.1,
        transparent: true,
        opacity: 0.6
    });
    const particles = new THREE.Points(geometry, material);
    scene.add(particles);
    return particles;
}

const particles = createParticles();

// Create chessboard
function createBoard() {
    // Board base
    const baseGeometry = new THREE.BoxGeometry(9, 0.3, 9);
    const baseMaterial = new THREE.MeshPhysicalMaterial({
        color: 0x1a1a2e,
        metalness: 0.6,
        roughness: 0.4
    });
    const base = new THREE.Mesh(baseGeometry, baseMaterial);
    base.position.y = -0.2;
    base.receiveShadow = true;
    scene.add(base);

    for (let row = 0; row < 8; row++) {
        boardState[row] = [];
        for (let col = 0; col < 8; col++) {
            const geometry = new THREE.BoxGeometry(0.95, 0.15, 0.95);
            const isLight = (row + col) % 2 === 0;
            
            const material = new THREE.MeshPhysicalMaterial({
                color: isLight ? 0x00ddff : 0x004466,
                transparent: true,
                opacity: 0.6,
                metalness: 0.5,
                roughness: 0.3,
                emissive: isLight ? 0x00ffff : 0x003344,
                emissiveIntensity: 0.3,
                clearcoat: 1.0,
                clearcoatRoughness: 0.1
            });
            
            const tile = new THREE.Mesh(geometry, material);
            tile.position.set(col - 3.5, 0, row - 3.5);
            tile.userData = { row, col, type: 'tile', originalColor: material.color.getHex(), originalEmissive: material.emissive.getHex() };
            tile.castShadow = false;
            tile.receiveShadow = true;
            scene.add(tile);
            boardState[row][col] = { tile, piece: null };
        }
    }
}

// Create realistic chess piece
function createPiece(type, team, row, col) {
    const group = new THREE.Group();
    let mainGeometry;
    
    if (type === 'pawn') {
        const base = new THREE.CylinderGeometry(0.25, 0.3, 0.1, 16);
        const stem = new THREE.CylinderGeometry(0.15, 0.2, 0.4, 16);
        const head = new THREE.SphereGeometry(0.18, 16, 16);
        
        const baseMesh = new THREE.Mesh(base);
        const stemMesh = new THREE.Mesh(stem);
        stemMesh.position.y = 0.25;
        const headMesh = new THREE.Mesh(head);
        headMesh.position.y = 0.5;
        
        group.add(baseMesh, stemMesh, headMesh);
    } else if (type === 'rook') {
        const base = new THREE.CylinderGeometry(0.3, 0.35, 0.15, 16);
        const tower = new THREE.CylinderGeometry(0.25, 0.28, 0.6, 16);
        const top = new THREE.BoxGeometry(0.35, 0.15, 0.35);
        const crenellation1 = new THREE.BoxGeometry(0.08, 0.15, 0.35);
        const crenellation2 = new THREE.BoxGeometry(0.35, 0.15, 0.08);
        
        const baseMesh = new THREE.Mesh(base);
        const towerMesh = new THREE.Mesh(tower);
        towerMesh.position.y = 0.375;
        const topMesh = new THREE.Mesh(top);
        topMesh.position.y = 0.75;
        
        group.add(baseMesh, towerMesh, topMesh);
    } else if (type === 'knight') {
        const base = new THREE.CylinderGeometry(0.28, 0.32, 0.12, 16);
        const neck = new THREE.CylinderGeometry(0.15, 0.2, 0.5, 16);
        const head = new THREE.BoxGeometry(0.25, 0.3, 0.35);
        const ear1 = new THREE.ConeGeometry(0.08, 0.15, 8);
        const ear2 = new THREE.ConeGeometry(0.08, 0.15, 8);
        
        const baseMesh = new THREE.Mesh(base);
        const neckMesh = new THREE.Mesh(neck);
        neckMesh.position.y = 0.31;
        neckMesh.rotation.z = 0.3;
        const headMesh = new THREE.Mesh(head);
        headMesh.position.set(0.15, 0.6, 0);
        const ear1Mesh = new THREE.Mesh(ear1);
        ear1Mesh.position.set(0.1, 0.8, 0.1);
        const ear2Mesh = new THREE.Mesh(ear2);
        ear2Mesh.position.set(0.1, 0.8, -0.1);
        
        group.add(baseMesh, neckMesh, headMesh, ear1Mesh, ear2Mesh);
    } else if (type === 'bishop') {
        const base = new THREE.CylinderGeometry(0.28, 0.32, 0.12, 16);
        const stem = new THREE.CylinderGeometry(0.15, 0.22, 0.5, 16);
        const head = new THREE.SphereGeometry(0.2, 16, 16);
        const tip = new THREE.SphereGeometry(0.08, 16, 16);
        const cut = new THREE.BoxGeometry(0.25, 0.1, 0.05);
        
        const baseMesh = new THREE.Mesh(base);
        const stemMesh = new THREE.Mesh(stem);
        stemMesh.position.y = 0.31;
        const headMesh = new THREE.Mesh(head);
        headMesh.position.y = 0.65;
        const tipMesh = new THREE.Mesh(tip);
        tipMesh.position.y = 0.9;
        const cutMesh = new THREE.Mesh(cut);
        cutMesh.position.set(0, 0.9, 0);
        cutMesh.rotation.z = Math.PI / 4;
        
        group.add(baseMesh, stemMesh, headMesh, tipMesh);
    } else if (type === 'queen') {
        const base = new THREE.CylinderGeometry(0.32, 0.38, 0.15, 16);
        const stem = new THREE.CylinderGeometry(0.18, 0.25, 0.5, 16);
        const crown = new THREE.CylinderGeometry(0.25, 0.22, 0.3, 16);
        const ball = new THREE.SphereGeometry(0.12, 16, 16);
        
        const baseMesh = new THREE.Mesh(base);
        const stemMesh = new THREE.Mesh(stem);
        stemMesh.position.y = 0.325;
        const crownMesh = new THREE.Mesh(crown);
        crownMesh.position.y = 0.725;
        const ballMesh = new THREE.Mesh(ball);
        ballMesh.position.y = 1;
        
        // Crown points
        for (let i = 0; i < 5; i++) {
            const point = new THREE.ConeGeometry(0.05, 0.2, 8);
            const pointMesh = new THREE.Mesh(point);
            const angle = (i / 5) * Math.PI * 2;
            pointMesh.position.set(Math.cos(angle) * 0.23, 0.95, Math.sin(angle) * 0.23);
            group.add(pointMesh);
        }
        
        group.add(baseMesh, stemMesh, crownMesh, ballMesh);
    } else if (type === 'king') {
        const base = new THREE.CylinderGeometry(0.32, 0.38, 0.15, 16);
        const stem = new THREE.CylinderGeometry(0.18, 0.25, 0.5, 16);
        const crown = new THREE.CylinderGeometry(0.25, 0.22, 0.35, 16);
        const crossV = new THREE.BoxGeometry(0.08, 0.35, 0.08);
        const crossH = new THREE.BoxGeometry(0.25, 0.08, 0.08);
        
        const baseMesh = new THREE.Mesh(base);
        const stemMesh = new THREE.Mesh(stem);
        stemMesh.position.y = 0.325;
        const crownMesh = new THREE.Mesh(crown);
        crownMesh.position.y = 0.75;
        const crossVMesh = new THREE.Mesh(crossV);
        crossVMesh.position.y = 1.1;
        const crossHMesh = new THREE.Mesh(crossH);
        crossHMesh.position.y = 1.1;
        
        group.add(baseMesh, stemMesh, crownMesh, crossVMesh, crossHMesh);
    }

    let material;
    if (team === 'solar') {
        material = new THREE.MeshPhysicalMaterial({
            color: 0xff8833,
            emissive: 0xff4400,
            emissiveIntensity: 0.6,
            metalness: 0.7,
            roughness: 0.2,
            clearcoat: 1.0,
            clearcoatRoughness: 0.1,
            transparent: true,
            opacity: 0.95,
            transmission: 0.1
        });
    } else {
        material = new THREE.MeshPhysicalMaterial({
            color: 0x111111,
            emissive: 0x00ccff,
            emissiveIntensity: 0.4,
            metalness: 0.9,
            roughness: 0.2,
            clearcoat: 0.8,
            clearcoatRoughness: 0.2
        });
    }

    group.traverse((child) => {
        if (child instanceof THREE.Mesh) {
            child.material = material;
            child.castShadow = true;
            child.receiveShadow = true;
        }
    });

    group.position.set(col - 3.5, 0.5, row - 3.5);
    group.userData = { type, team, row, col, isPiece: true };
    scene.add(group);
    pieces.push(group);
    boardState[row][col].piece = group;
    return group;
}

// Initialize chess pieces
function initializePieces() {
    const backRow = ['rook', 'knight', 'bishop', 'queen', 'king', 'bishop', 'knight', 'rook'];
    
    // Solar Flare pieces (bottom)
    for (let col = 0; col < 8; col++) {
        createPiece(backRow[col], 'solar', 0, col);
        createPiece('pawn', 'solar', 1, col);
    }
    
    // Glacial Obsidian pieces (top)
    for (let col = 0; col < 8; col++) {
        createPiece('pawn', 'glacial', 6, col);
        createPiece(backRow[col], 'glacial', 7, col);
    }
}

// Create capture effect
function createCaptureEffect(x, y, z) {
    const geometry = new THREE.SphereGeometry(0.5, 16, 16);
    const material = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 1
    });
    const sphere = new THREE.Mesh(geometry, material);
    sphere.position.set(x, y, z);
    scene.add(sphere);

    let scale = 1;
    let opacity = 1;
    const animate = () => {
        scale += 0.1;
        opacity -= 0.05;
        sphere.scale.set(scale, scale, scale);
        material.opacity = opacity;
        if (opacity > 0) {
            requestAnimationFrame(animate);
        } else {
            scene.remove(sphere);
        }
    };
    animate();

    // Ripple effect on board
    for (let row = 0; row < 8; row++) {
        for (let col = 0; col < 8; col++) {
            const tile = boardState[row][col].tile;
            const dist = Math.sqrt(Math.pow(tile.position.x - x, 2) + Math.pow(tile.position.z - z, 2));
            setTimeout(() => {
                tile.material.emissiveIntensity = 1;
                setTimeout(() => {
                    tile.material.emissiveIntensity = 0.2;
                }, 200);
            }, dist * 50);
        }
    }
}

// Lighting
const ambientLight = new THREE.AmbientLight(0x404060, 0.8);
scene.add(ambientLight);

const mainLight = new THREE.DirectionalLight(0xffffff, 1.5);
mainLight.position.set(5, 10, 5);
mainLight.castShadow = true;
mainLight.shadow.mapSize.width = 2048;
mainLight.shadow.mapSize.height = 2048;
mainLight.shadow.camera.near = 0.5;
mainLight.shadow.camera.far = 50;
mainLight.shadow.camera.left = -10;
mainLight.shadow.camera.right = 10;
mainLight.shadow.camera.top = 10;
mainLight.shadow.camera.bottom = -10;
scene.add(mainLight);

const solarLight = new THREE.PointLight(0xff6600, 2, 25);
solarLight.position.set(-6, 6, -6);
solarLight.castShadow = true;
scene.add(solarLight);

const glacialLight = new THREE.PointLight(0x00ffff, 2, 25);
glacialLight.position.set(6, 6, 6);
glacialLight.castShadow = true;
scene.add(glacialLight);

const fillLight = new THREE.HemisphereLight(0x4466ff, 0x221133, 0.6);
scene.add(fillLight);

// Camera position
camera.position.set(0, 10, 12);
camera.lookAt(0, 0, 0);

// Initialize game
createBoard();
initializePieces();

// Chess move validation
function isValidMove(piece, fromRow, fromCol, toRow, toCol) {
    const type = piece.userData.type;
    const team = piece.userData.team;
    const targetPiece = boardState[toRow][toCol].piece;
    
    // Can't capture own piece
    if (targetPiece && targetPiece.userData.team === team) {
        return false;
    }
    
    const rowDiff = toRow - fromRow;
    const colDiff = toCol - fromCol;
    const absRowDiff = Math.abs(rowDiff);
    const absColDiff = Math.abs(colDiff);
    
    switch (type) {
        case 'pawn':
            const direction = team === 'solar' ? 1 : -1;
            const startRow = team === 'solar' ? 1 : 6;
            
            // Move forward
            if (colDiff === 0 && !targetPiece) {
                if (rowDiff === direction) return true;
                if (fromRow === startRow && rowDiff === 2 * direction && !boardState[fromRow + direction][fromCol].piece) return true;
            }
            // Capture diagonally
            if (absColDiff === 1 && rowDiff === direction && targetPiece) {
                return true;
            }
            return false;
            
        case 'rook':
            if (rowDiff === 0 || colDiff === 0) {
                return isPathClear(fromRow, fromCol, toRow, toCol);
            }
            return false;
            
        case 'knight':
            return (absRowDiff === 2 && absColDiff === 1) || (absRowDiff === 1 && absColDiff === 2);
            
        case 'bishop':
            if (absRowDiff === absColDiff) {
                return isPathClear(fromRow, fromCol, toRow, toCol);
            }
            return false;
            
        case 'queen':
            if (rowDiff === 0 || colDiff === 0 || absRowDiff === absColDiff) {
                return isPathClear(fromRow, fromCol, toRow, toCol);
            }
            return false;
            
        case 'king':
            return absRowDiff <= 1 && absColDiff <= 1;
            
        default:
            return false;
    }
}

// Check if path is clear (for rook, bishop, queen)
function isPathClear(fromRow, fromCol, toRow, toCol) {
    const rowStep = toRow > fromRow ? 1 : toRow < fromRow ? -1 : 0;
    const colStep = toCol > fromCol ? 1 : toCol < fromCol ? -1 : 0;
    
    let currentRow = fromRow + rowStep;
    let currentCol = fromCol + colStep;
    
    while (currentRow !== toRow || currentCol !== toCol) {
        if (boardState[currentRow][currentCol].piece) {
            return false;
        }
        currentRow += rowStep;
        currentCol += colStep;
    }
    
    return true;
}

// Highlight valid moves
function highlightValidMoves(piece) {
    const fromRow = piece.userData.row;
    const fromCol = piece.userData.col;
    
    for (let row = 0; row < 8; row++) {
        for (let col = 0; col < 8; col++) {
            const tile = boardState[row][col].tile;
            if (isValidMove(piece, fromRow, fromCol, row, col)) {
                tile.material.color.setHex(0x00ff00);
                tile.material.emissive.setHex(0x00ff00);
                tile.material.emissiveIntensity = 0.7;
                tile.material.opacity = 0.8;
            }
        }
    }
}

// Clear highlights
function clearHighlights() {
    for (let row = 0; row < 8; row++) {
        for (let col = 0; col < 8; col++) {
            const tile = boardState[row][col].tile;
            tile.material.color.setHex(tile.userData.originalColor);
            tile.material.emissive.setHex(tile.userData.originalEmissive);
            tile.material.emissiveIntensity = 0.3;
            tile.material.opacity = 0.6;
        }
    }
}

// Mouse/Touch interaction
function onMouseClick(event) {
    // Ignore if dragging camera or two-finger touch
    if (isDragging || isTwoFingerTouch) return;
    
    mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
    mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;

    raycaster.setFromCamera(mouse, camera);
    const intersects = raycaster.intersectObjects(scene.children, true);

    if (intersects.length > 0) {
        const object = intersects[0].object;
        
        // Check if clicked on a piece (pieces are groups, so check parent)
        let clickedPiece = null;
        if (object.parent && object.parent.userData.isPiece) {
            clickedPiece = object.parent;
        }

        // Select a piece
        if (clickedPiece && clickedPiece.userData.team === currentTurn && !selectedPiece) {
            selectedPiece = clickedPiece;
            selectedPiece.position.y = 0.8;
            
            // Enhance glow
            selectedPiece.traverse((child) => {
                if (child instanceof THREE.Mesh) {
                    child.material.emissiveIntensity = 1.2;
                }
            });
            
            highlightValidMoves(selectedPiece);
            updateHint(`Selected ${selectedPiece.userData.type}. Click a green tile to move.`);
            showMessage(`${selectedPiece.userData.type.toUpperCase()} selected`, 1000);
        } 
        // Move to a tile
        else if (selectedPiece && object.userData.type === 'tile') {
            const targetRow = object.userData.row;
            const targetCol = object.userData.col;
            const oldRow = selectedPiece.userData.row;
            const oldCol = selectedPiece.userData.col;

            // Validate move
            if (!isValidMove(selectedPiece, oldRow, oldCol, targetRow, targetCol)) {
                showMessage('Invalid move!', 1500);
                selectedPiece.position.y = 0.5;
                selectedPiece.traverse((child) => {
                    if (child instanceof THREE.Mesh) {
                        child.material.emissiveIntensity = selectedPiece.userData.team === 'solar' ? 0.6 : 0.4;
                    }
                });
                selectedPiece = null;
                clearHighlights();
                updateHint(`Click on a ${currentTurn === 'solar' ? 'orange' : 'black'} piece to select.`);
                return;
            }

            // Check if there's a piece to capture
            const targetPiece = boardState[targetRow][targetCol].piece;
            if (targetPiece && targetPiece.userData.team !== currentTurn) {
                createCaptureEffect(targetPiece.position.x, targetPiece.position.y, targetPiece.position.z);
                scene.remove(targetPiece);
                pieces.splice(pieces.indexOf(targetPiece), 1);
                showMessage(`${targetPiece.userData.type.toUpperCase()} captured!`, 1500);
            }

            // Animate piece movement
            const startY = selectedPiece.position.y;
            const targetX = targetCol - 3.5;
            const targetZ = targetRow - 3.5;
            let progress = 0;
            
            const animateMove = () => {
                progress += 0.1;
                if (progress <= 1) {
                    selectedPiece.position.x += (targetX - selectedPiece.position.x) * 0.2;
                    selectedPiece.position.z += (targetZ - selectedPiece.position.z) * 0.2;
                    selectedPiece.position.y = startY + Math.sin(progress * Math.PI) * 0.5;
                    requestAnimationFrame(animateMove);
                } else {
                    selectedPiece.position.set(targetX, 0.5, targetZ);
                    selectedPiece.userData.row = targetRow;
                    selectedPiece.userData.col = targetCol;
                    
                    selectedPiece.traverse((child) => {
                        if (child instanceof THREE.Mesh) {
                            child.material.emissiveIntensity = selectedPiece.userData.team === 'solar' ? 0.6 : 0.4;
                        }
                    });

                    // Update board state
                    boardState[oldRow][oldCol].piece = null;
                    boardState[targetRow][targetCol].piece = selectedPiece;

                    clearHighlights();
                    selectedPiece = null;
                    currentTurn = currentTurn === 'solar' ? 'glacial' : 'solar';
                    const turnName = currentTurn === 'solar' ? 'Solar Flare (Orange)' : 'Glacial Obsidian (Black)';
                    document.getElementById('turn').textContent = `Turn: ${turnName}`;
                    updateHint(`Click on a ${currentTurn === 'solar' ? 'orange' : 'black'} piece to select.`);
                }
            };
            animateMove();

            // Tile pulse effect
            object.material.emissiveIntensity = 1;
            setTimeout(() => {
                object.material.emissiveIntensity = 0.3;
            }, 300);
        } 
        // Switch selection to another piece
        else if (selectedPiece && clickedPiece && clickedPiece.userData.team === currentTurn) {
            selectedPiece.position.y = 0.5;
            selectedPiece.traverse((child) => {
                if (child instanceof THREE.Mesh) {
                    child.material.emissiveIntensity = selectedPiece.userData.team === 'solar' ? 0.6 : 0.4;
                }
            });
            clearHighlights();
            
            selectedPiece = clickedPiece;
            selectedPiece.position.y = 0.8;
            selectedPiece.traverse((child) => {
                if (child instanceof THREE.Mesh) {
                    child.material.emissiveIntensity = 1.2;
                }
            });
            highlightValidMoves(selectedPiece);
            updateHint(`Selected ${selectedPiece.userData.type}. Click a green tile to move.`);
        }
        // Deselect if clicking empty space
        else if (selectedPiece && !clickedPiece && object.userData.type === 'tile') {
            const targetRow = object.userData.row;
            const targetCol = object.userData.col;
            const oldRow = selectedPiece.userData.row;
            const oldCol = selectedPiece.userData.col;
            
            if (!isValidMove(selectedPiece, oldRow, oldCol, targetRow, targetCol)) {
                showMessage('Click a valid green tile or select another piece', 1500);
            }
        }
    }
}

// Camera rotation controls
function updateCameraPosition() {
    const radius = 12;
    camera.position.x = Math.sin(cameraAngle) * radius;
    camera.position.z = Math.cos(cameraAngle) * radius;
    camera.position.y = cameraHeight;
    camera.lookAt(0, 0, 0);
}

// Show message
function showMessage(text, duration = 2000) {
    const msg = document.getElementById('message');
    msg.textContent = text;
    msg.style.display = 'block';
    setTimeout(() => {
        msg.style.display = 'none';
    }, duration);
}

// Update hint
function updateHint(text) {
    document.getElementById('hint').textContent = text;
}

// Reset game
function resetGame() {
    // Remove all pieces
    pieces.forEach(piece => scene.remove(piece));
    pieces.length = 0;
    
    // Clear board state
    for (let row = 0; row < 8; row++) {
        for (let col = 0; col < 8; col++) {
            boardState[row][col].piece = null;
        }
    }
    
    // Reset game state
    selectedPiece = null;
    currentTurn = 'solar';
    document.getElementById('turn').textContent = 'Turn: Solar Flare (Orange)';
    clearHighlights();
    
    // Reinitialize pieces
    initializePieces();
    updateHint('Click on an orange piece to start!');
    showMessage('Game Reset!', 1500);
}

document.getElementById('resetBtn').addEventListener('click', resetGame);

window.addEventListener('click', onMouseClick);
window.addEventListener('touchend', (e) => {
    if (e.touches.length === 0 && !isTwoFingerTouch && e.changedTouches.length === 1) {
        const touch = e.changedTouches[0];
        const fakeEvent = {
            clientX: touch.clientX,
            clientY: touch.clientY
        };
        onMouseClick(fakeEvent);
    }
});

// Hover effect
window.addEventListener('mousemove', (e) => {
    if (!isDragging) {
        mouse.x = (e.clientX / window.innerWidth) * 2 - 1;
        mouse.y = -(e.clientY / window.innerHeight) * 2 + 1;
        
        raycaster.setFromCamera(mouse, camera);
        const intersects = raycaster.intersectObjects(scene.children, true);
        
        document.getElementById('container').style.cursor = 'default';
        
        if (intersects.length > 0) {
            const object = intersects[0].object;
            if (object.parent && object.parent.userData.isPiece) {
                const piece = object.parent;
                if (piece.userData.team === currentTurn && !selectedPiece) {
                    document.getElementById('container').style.cursor = 'pointer';
                }
            } else if (object.userData.type === 'tile' && selectedPiece) {
                const targetRow = object.userData.row;
                const targetCol = object.userData.col;
                const fromRow = selectedPiece.userData.row;
                const fromCol = selectedPiece.userData.col;
                
                if (isValidMove(selectedPiece, fromRow, fromCol, targetRow, targetCol)) {
                    document.getElementById('container').style.cursor = 'pointer';
                }
            }
        }
    }
});

window.addEventListener('mousedown', (e) => {
    if (e.button === 2) { // Right click
        isDragging = true;
        previousMousePosition = { x: e.clientX, y: e.clientY };
        document.getElementById('container').classList.add('rotating');
    }
});

window.addEventListener('mousemove', (e) => {
    if (isDragging) {
        const deltaX = e.clientX - previousMousePosition.x;
        const deltaY = e.clientY - previousMousePosition.y;
        
        cameraAngle += deltaX * 0.01;
        cameraHeight = Math.max(5, Math.min(15, cameraHeight - deltaY * 0.05));
        
        updateCameraPosition();
        
        previousMousePosition = { x: e.clientX, y: e.clientY };
    }
});

window.addEventListener('mouseup', () => {
    isDragging = false;
    document.getElementById('container').classList.remove('rotating');
});

window.addEventListener('contextmenu', (e) => {
    e.preventDefault();
});

window.addEventListener('wheel', (e) => {
    e.preventDefault();
    cameraHeight = Math.max(5, Math.min(15, cameraHeight + e.deltaY * 0.01));
    updateCameraPosition();
}, { passive: false });

// Touch event handlers
function getTouchDistance(touch1, touch2) {
    const dx = touch1.clientX - touch2.clientX;
    const dy = touch1.clientY - touch2.clientY;
    return Math.sqrt(dx * dx + dy * dy);
}

function getTouchCenter(touch1, touch2) {
    return {
        x: (touch1.clientX + touch2.clientX) / 2,
        y: (touch1.clientY + touch2.clientY) / 2
    };
}

window.addEventListener('touchstart', (e) => {
    if (e.touches.length === 2) {
        e.preventDefault();
        isTwoFingerTouch = true;
        const touch1 = e.touches[0];
        const touch2 = e.touches[1];
        touchStartDistance = getTouchDistance(touch1, touch2);
        const center = getTouchCenter(touch1, touch2);
        previousMousePosition = center;
    } else if (e.touches.length === 1) {
        isTwoFingerTouch = false;
        const currentTime = new Date().getTime();
        const tapLength = currentTime - lastTouchTime;
        
        // Double tap to deselect
        if (tapLength < 300 && tapLength > 0) {
            if (selectedPiece) {
                selectedPiece.position.y = 0.5;
                selectedPiece.traverse((child) => {
                    if (child instanceof THREE.Mesh) {
                        child.material.emissiveIntensity = selectedPiece.userData.team === 'solar' ? 0.6 : 0.4;
                    }
                });
                selectedPiece = null;
                clearHighlights();
                updateHint(`Tap on a ${currentTurn === 'solar' ? 'orange' : 'black'} piece to select.`);
            }
        }
        lastTouchTime = currentTime;
    }
}, { passive: false });

window.addEventListener('touchmove', (e) => {
    if (e.touches.length === 2) {
        e.preventDefault();
        isTwoFingerTouch = true;
        const touch1 = e.touches[0];
        const touch2 = e.touches[1];
        
        // Pinch to zoom
        const currentDistance = getTouchDistance(touch1, touch2);
        const distanceDelta = currentDistance - touchStartDistance;
        cameraHeight = Math.max(5, Math.min(15, cameraHeight - distanceDelta * 0.02));
        touchStartDistance = currentDistance;
        
        // Two-finger drag to rotate
        const center = getTouchCenter(touch1, touch2);
        const deltaX = center.x - previousMousePosition.x;
        cameraAngle += deltaX * 0.01;
        previousMousePosition = center;
        
        updateCameraPosition();
    }
}, { passive: false });

window.addEventListener('touchend', (e) => {
    if (e.touches.length < 2) {
        isTwoFingerTouch = false;
    }
}, { passive: false });

// Touch control buttons
document.getElementById('rotateLeftBtn').addEventListener('click', (e) => {
    e.stopPropagation();
    cameraAngle -= Math.PI / 4;
    updateCameraPosition();
});

document.getElementById('rotateRightBtn').addEventListener('click', (e) => {
    e.stopPropagation();
    cameraAngle += Math.PI / 4;
    updateCameraPosition();
});

window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});

// Prevent default touch behaviors
document.addEventListener('touchmove', (e) => {
    if (e.touches.length > 1) {
        e.preventDefault();
    }
}, { passive: false });

// Detect mobile device
const isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
if (isMobile) {
    updateHint('Tap on an orange piece to start!');
}

// Animation loop
let time = 0;
function animate() {
    requestAnimationFrame(animate);
    time += 0.01;

    // Animate nebula
    nebula.material.uniforms.time.value = time;

    // Animate particles
    particles.rotation.y += 0.001;
    const positions = particles.geometry.attributes.position.array;
    for (let i = 1; i < positions.length; i += 3) {
        positions[i] += Math.sin(time + i) * 0.01;
    }
    particles.geometry.attributes.position.needsUpdate = true;

    // Animate lights
    solarLight.intensity = 2 + Math.sin(time * 2) * 0.5;
    glacialLight.intensity = 2 + Math.cos(time * 2) * 0.5;

    // Subtle board tile pulse
    for (let row = 0; row < 8; row++) {
        for (let col = 0; col < 8; col++) {
            const tile = boardState[row][col].tile;
            if (tile.material.color.getHex() === tile.userData.originalColor) {
                tile.material.emissiveIntensity = 0.3 + Math.sin(time * 0.5 + row + col) * 0.05;
            }
        }
    }

    renderer.render(scene, camera);
}

animate();
