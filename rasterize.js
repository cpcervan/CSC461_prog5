/* GLOBAL CONSTANTS AND VARIABLES */

/* assignment specific globals */
const INPUT_TRIANGLES_URL = "https://ncsucgclass.github.io/prog4/triangles.json"; // triangles file loc
const INPUT_ELLIPSOIDS_URL = "https://ncsucgclass.github.io/prog4/ellipsoids.json"; // ellipsoids file loc
var defaultEye = vec3.fromValues(0,25,25);
var defaultCenter = vec3.fromValues(0,0,5);
var defaultUp = vec3.fromValues(0,1,0);
var lightAmbient = vec3.fromValues(1,1,1); // default light ambient emission
var lightDiffuse = vec3.fromValues(1,1,1); // default light diffuse emission
var lightSpecular = vec3.fromValues(1,1,1); // default light specular emission
var lightPosition = vec3.fromValues(-0.5,1.5,-0.5); // default light position
var rotateTheta = Math.PI/50; // how much to rotate models by with each key press

/* webgl and geometry data */
var gl = null; // the all powerful gl object. It's all here folks!
var inputTriangles = []; // the triangle data as loaded from input files
var numTriangleSets = 0; // how many triangle sets in input scene
var inputEllipsoids = []; // the ellipsoid data as loaded from input files
var numEllipsoids = 0; // how many ellipsoids in the input scene
var vertexBuffers = []; // this contains vertex coordinate lists by set, in triples
var normalBuffers = []; // this contains normal component lists by set, in triples
var triSetSizes = []; // this contains the size of each triangle set
var triangleBuffers = []; // lists of indices into vertexBuffers by set, in triples
var viewDelta = 0; // how much to displace view with each key press
var uvBuffers = [];
var textures = [];
var lightMapTexture = null;

/* shader parameter locations */
var vPosAttribLoc; // where to put position for vertex shader
var mMatrixULoc; // where to put model matrix for vertex shader
var pvmMatrixULoc; // where to put project model view matrix for vertex shader
var ambientULoc; // where to put ambient reflecivity for fragment shader
var diffuseULoc; // where to put diffuse reflecivity for fragment shader
var specularULoc; // where to put specular reflecivity for fragment shader
var shininessULoc; // where to put specular exponent for fragment shader
var vUVAttribLoc;
var samplerULoc;
var blendModeULoc;
var useTextureULoc;
var eyePositionULoc;
var lightMapLoc;
var useLightMapLoc;
var alphaULoc;

/* interaction variables */
var Eye = vec3.clone(defaultEye); // eye position in world space
var Center = vec3.clone(defaultCenter); // view direction in world space
var Up = vec3.clone(defaultUp); // view up vector in world space
var blendMode = 1; // 0 = replace, 1 = modulate
var sortTransparency = false;

var SHOW_ORIGINAL_TRIANGLE_MODELS = false;

// Centipede animation state
var centipedes = [];

var centipedeSegments = [];
var centipedePath = [];
var mushroomCells = new Set();
var mushrooms = new Map();

var centipedeHead = { col: 16, row: 0 };
var centipedeDirection = Math.random() < 0.5 ? -1 : 1;
var centipedeVerticalDirection = 1;

var centipedeStepDelay = 100; // milliseconds between movements
var lastCentipedeStep = 0;

// Player and game state
var blasterBase = null;
var blasterBarrel = null;

var playerX = 0;
var playerZ = 13.0;
var playerSpeed = 10.0;

var playerKeys = {
    ArrowUp: false,
    ArrowDown: false,
    ArrowLeft: false,
    ArrowRight: false
};

var lives = 3;
var gameOver = false;
var playerInvulnerableUntil = 0;
var lastPlayerUpdate = 0;

var shotObject = null;
var activeShot = null;
var shotSpeed = 100.0;
var lastShotUpdate = 0;

// Spider state
var spiderObject = null;
var spiderActive = false;
var spiderX = 0;
var spiderZ = 0;

var spiderSpeed = 5.0;
var spiderPath = [];
var spiderPathIndex = 0;
var lastSpiderUpdate = 0;

var currentLevel = 1;
var levelTransition = false;
var levelTransitionStart = 0;
var spiderSpawnedThisLevel = false;

// Flea state
var fleaObject = null;
var fleaActive = false;
var fleaX = 0;
var fleaZ = 0;

var fleaSpeed = 12.0;
var fleaHit = false;
var lastFleaUpdate = 0;
var fleaDropChance = 0.25;

// Scorpion state
var scorpionObject = null;
var scorpionActive = false;
var scorpionX = 0;
var scorpionZ = 0;
var scorpionDirection = 1;

var scorpionSpeed = 7.0;
var lastScorpionUpdate = 0;

// Scoring
var score = 0;
var nextExtraLifeScore = 12000;

var regeneratingMushrooms = [];
var lastMushroomRegeneration = 0;

// Audio system
var audioContext = null;
var soundEnabled = true;

var explosions = [];
var explosionColors = [
    [1.0, 0.35, 0.05],
    [1.0, 0.8, 0.1],
    [1.0, 0.15, 0.05]
];

function loadTexture(texturePath) {
    var texture = gl.createTexture();

    gl.bindTexture(gl.TEXTURE_2D, texture);

    // Temporary pixel while image loads
    gl.texImage2D(
        gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0,
        gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255])
    );

    var image = new Image();
    image.crossOrigin = "anonymous";

    image.onload = function() {
        gl.bindTexture(gl.TEXTURE_2D, texture);

        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);

        gl.texImage2D(
            gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA,
            gl.UNSIGNED_BYTE, image
        );

        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    };

    image.src = texturePath;

    return texture;
}

var USE_LOCAL_FILE = false; 
document.addEventListener("keydown", function (event) {
    if (event.key == "!") {
        event.preventDefault();
        USE_LOCAL_FILE = !USE_LOCAL_FILE;
        main();
    }
});

// ASSIGNMENT HELPER FUNCTIONS

// get the JSON file from the passed URL
function getJSONFile(url,descr) {
    try {
        if ((typeof(url) !== "string") || (typeof(descr) !== "string"))
            throw "getJSONFile: parameter not a string";
        else {
            var httpReq = new XMLHttpRequest(); // a new http request
            httpReq.open("GET",url,false); // init the request
            httpReq.send(null); // send the request
            var startTime = Date.now();
            while ((httpReq.status !== 200) && (httpReq.readyState !== XMLHttpRequest.DONE)) {
                if ((Date.now()-startTime) > 3000)
                    break;
            } // until its loaded or we time out after three seconds
            if ((httpReq.status !== 200) || (httpReq.readyState !== XMLHttpRequest.DONE))
                throw "Unable to open "+descr+" file!";
            else
                return JSON.parse(httpReq.response); 
        } // end if good params
    } // end try    
    
    catch(e) {
        console.log(e);
        return(String.null);
    }
} // end get input json file

// does stuff when keys are pressed
function handleKeyDown(event) { 
    initializeAudio();
    
    const modelEnum = {TRIANGLES: "triangles", ELLIPSOID: "ellipsoid"}; // enumerated model type
    const dirEnum = {NEGATIVE: -1, POSITIVE: 1}; // enumerated rotation direction
    
    function highlightModel(modelType,whichModel) {
        if (handleKeyDown.modelOn != null)
            handleKeyDown.modelOn.on = false;
        handleKeyDown.whichOn = whichModel;
        if (modelType == modelEnum.TRIANGLES)
            handleKeyDown.modelOn = inputTriangles[whichModel]; 
        else
            handleKeyDown.modelOn = inputEllipsoids[whichModel]; 
        handleKeyDown.modelOn.on = true; 
    } // end highlight model
    
    function translateModel(offset) {
        if (handleKeyDown.modelOn != null)
            vec3.add(handleKeyDown.modelOn.translation,handleKeyDown.modelOn.translation,offset);
    } // end translate model

    function rotateModel(axis,direction) {
        if (handleKeyDown.modelOn != null) {
            var newRotation = mat4.create();

            mat4.fromRotation(newRotation,direction*rotateTheta,axis); // get a rotation matrix around passed axis
            vec3.transformMat4(handleKeyDown.modelOn.xAxis,handleKeyDown.modelOn.xAxis,newRotation); // rotate model x axis tip
            vec3.transformMat4(handleKeyDown.modelOn.yAxis,handleKeyDown.modelOn.yAxis,newRotation); // rotate model y axis tip
        } // end if there is a highlighted model
    } // end rotate model
    
    // set up needed view params
    var lookAt = vec3.create(), viewRight = vec3.create(), temp = vec3.create(); // lookat, right & temp vectors
    lookAt = vec3.normalize(lookAt,vec3.subtract(temp,Center,Eye)); // get lookat vector
    viewRight = vec3.normalize(viewRight,vec3.cross(temp,lookAt,Up)); // get view right vector
    
    // highlight static variables
    handleKeyDown.whichOn = handleKeyDown.whichOn == undefined ? -1 : handleKeyDown.whichOn; // nothing selected initially
    handleKeyDown.modelOn = handleKeyDown.modelOn == undefined ? null : handleKeyDown.modelOn; // nothing selected initially

    // Player movement keys
    if (event.code in playerKeys) {
        event.preventDefault();
        playerKeys[event.code] = true;
        return;
    }

    // Player shooting
    if (event.code === "Space") {
        event.preventDefault();

        if (!event.repeat && activeShot === null && !gameOver) {
            createBugBlasterShot();
            playSound("fire");
        }

        return;
    }

    switch (event.code) {
        // view change
        case "KeyA": // translate view left, rotate left with shift
            Center = vec3.add(Center,Center,vec3.scale(temp,viewRight,viewDelta));
            if (!event.getModifierState("Shift"))
                Eye = vec3.add(Eye,Eye,vec3.scale(temp,viewRight,viewDelta));
            break;
        case "KeyD": // translate view right, rotate right with shift
            Center = vec3.add(Center,Center,vec3.scale(temp,viewRight,-viewDelta));
            if (!event.getModifierState("Shift"))
                Eye = vec3.add(Eye,Eye,vec3.scale(temp,viewRight,-viewDelta));
            break;
        case "KeyS": // translate view backward, rotate up with shift
            if (event.getModifierState("Shift")) {
                Center = vec3.add(Center,Center,vec3.scale(temp,Up,viewDelta));
                Up = vec3.cross(Up,viewRight,vec3.subtract(lookAt,Center,Eye)); /* global side effect */
            } else {
                Eye = vec3.add(Eye,Eye,vec3.scale(temp,lookAt,-viewDelta));
                Center = vec3.add(Center,Center,vec3.scale(temp,lookAt,-viewDelta));
            } // end if shift not pressed
            break;
        case "KeyW": // translate view forward, rotate down with shift
            if (event.getModifierState("Shift")) {
                Center = vec3.add(Center,Center,vec3.scale(temp,Up,-viewDelta));
                Up = vec3.cross(Up,viewRight,vec3.subtract(lookAt,Center,Eye)); /* global side effect */
            } else {
                Eye = vec3.add(Eye,Eye,vec3.scale(temp,lookAt,viewDelta));
                Center = vec3.add(Center,Center,vec3.scale(temp,lookAt,viewDelta));
            } // end if shift not pressed
            break;
        case "KeyQ": // translate view up, rotate counterclockwise with shift
            if (event.getModifierState("Shift"))
                Up = vec3.normalize(Up,vec3.add(Up,Up,vec3.scale(temp,viewRight,-viewDelta)));
            else {
                Eye = vec3.add(Eye,Eye,vec3.scale(temp,Up,viewDelta));
                Center = vec3.add(Center,Center,vec3.scale(temp,Up,viewDelta));
            } // end if shift not pressed
            break;
        case "KeyE": // translate view down, rotate clockwise with shift
            if (event.getModifierState("Shift"))
                Up = vec3.normalize(Up,vec3.add(Up,Up,vec3.scale(temp,viewRight,viewDelta)));
            else {
                Eye = vec3.add(Eye,Eye,vec3.scale(temp,Up,-viewDelta));
                Center = vec3.add(Center,Center,vec3.scale(temp,Up,-viewDelta));
            } // end if shift not pressed
            break;
        case "Escape": // reset view to default
            Eye = vec3.copy(Eye,defaultEye);
            Center = vec3.copy(Center,defaultCenter);
            Up = vec3.copy(Up,defaultUp);
            break;
            
        // model transformation
        case "KeyK": // translate left, rotate left with shift
            if (event.getModifierState("Shift"))
                rotateModel(Up,dirEnum.NEGATIVE);
            else
                translateModel(vec3.scale(temp,viewRight,viewDelta));
            break;
        case "Semicolon": // translate right, rotate right with shift
            if (event.getModifierState("Shift"))
                rotateModel(Up,dirEnum.POSITIVE);
            else
                translateModel(vec3.scale(temp,viewRight,-viewDelta));
            break;
        case "KeyL": // translate backward, rotate up with shift
            if (event.getModifierState("Shift"))
                rotateModel(viewRight,dirEnum.POSITIVE);
            else
                translateModel(vec3.scale(temp,lookAt,-viewDelta));
            break;
        case "KeyO": // translate forward, rotate down with shift
            if (event.getModifierState("Shift"))
                rotateModel(viewRight,dirEnum.NEGATIVE);
            else
                translateModel(vec3.scale(temp,lookAt,viewDelta));
            break;
        case "KeyI": // translate up, rotate counterclockwise with shift 
            if (event.getModifierState("Shift"))
                rotateModel(lookAt,dirEnum.POSITIVE);
            else
                translateModel(vec3.scale(temp,Up,viewDelta));
            break;
        case "KeyP": // translate down, rotate clockwise with shift
            if (event.getModifierState("Shift"))
                rotateModel(lookAt,dirEnum.NEGATIVE);
            else
                translateModel(vec3.scale(temp,Up,-viewDelta));
            break;
        case "Backspace": // reset model transforms to default
            for (var whichTriSet=0; whichTriSet<numTriangleSets; whichTriSet++) {
                vec3.set(inputTriangles[whichTriSet].translation,0,0,0);
                vec3.set(inputTriangles[whichTriSet].xAxis,1,0,0);
                vec3.set(inputTriangles[whichTriSet].yAxis,0,1,0);
            } // end for all triangle sets
            for (var whichEllipsoid=0; whichEllipsoid<numEllipsoids; whichEllipsoid++) {
                vec3.set(inputEllipsoids[whichEllipsoid].translation,0,0,0);
                vec3.set(inputEllipsoids[whichTriSet].xAxis,1,0,0);
                vec3.set(inputEllipsoids[whichTriSet].yAxis,0,1,0);
            } // end for all ellipsoids
            break;

        // Input toggles
        case "KeyB":
            blendMode = (blendMode + 1) % 2;
            console.log(
                blendMode === 0 ? "Texture Replace Mode" : "Texture Modulate Mode"
            );
            break;
        case "Comma":
            sortTransparency = false;
            console.log("Transparency sorting OFF");
            break;

        case "Period":
            sortTransparency = true;
            console.log("Transparency sorting ON");
            break;
    } // end switch
} // end handleKeyDown

// set up the webGL environment
function setupWebGL() {
    
    // Set up keys
    document.onkeydown = handleKeyDown; // call this when key pressed
    document.addEventListener("keyup", function(event) {
        if (event.code in playerKeys) {
            playerKeys[event.code] = false;
        }
    });

    var imageCanvas = document.getElementById("myImageCanvas"); // create a 2d canvas
      var cw = imageCanvas.width, ch = imageCanvas.height; 
      imageContext = imageCanvas.getContext("2d"); 
      var bkgdImage = new Image(); 
      bkgdImage.crossOrigin = "Anonymous";
      bkgdImage.src = "https://ncsucgclass.github.io/prog3/sky.jpg";
      bkgdImage.onload = function(){
          var iw = bkgdImage.width, ih = bkgdImage.height;
          imageContext.drawImage(bkgdImage,0,0,iw,ih,0,0,cw,ch);   
     }

     
    // Get the canvas and context
    var canvas = document.getElementById("myWebGLCanvas"); // create a js canvas
    gl = canvas.getContext("webgl"); // get a webgl object from it
    
    try {
      if (gl == null) {
        throw "unable to create gl context -- is your browser gl ready?";
      } else {
        //gl.clearColor(0.0, 0.0, 0.0, 1.0); // use black when we clear the frame buffer
        gl.clearDepth(1.0); // use max when we clear the depth buffer
        gl.enable(gl.DEPTH_TEST); // use hidden surface removal (with zbuffering)
        gl.enable(gl.BLEND);
        gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      }
    } // end try
    
    catch(e) {
      console.log(e);
    } // end catch
 
} // end setupWebGL

var objects;
function addEllipsoid(x, y, z, a, b, c, color, shininess) {
    var object = {
        x: x, y: y, z: z, a: a, b: b, c: c,
        ambient: [color[0] * 0.38, color[1] * 0.38, color[2] * 0.38],
        diffuse: color,
        specular: [0.22, 0.22, 0.22],
        n: shininess || 24
    };

    objects.push(object);
    return object;  
}

// Generate the Centipede Part 2 scene.
function makeCentipedeScene() {
    objects = [];
    centipedes = [];
    mushroomCells = new Set();
    mushrooms = new Map();

    var initialHead = { col: 16, row: 0 };
    var initialDirection = Math.random() < 0.5 ? -1 : 1;

    var initialSegments = [];
    var initialPath = [];


    // Playing field
    addEllipsoid(
        0, -0.48, 0,
        160.4, 0.16, 150.4,
        [0.055, 0.075, 0.12],
        8
    );

    // Mushroom field: 32 columns and 30 rows.
    // Rows 0-2 and 26-29 are empty.
    // Two mushrooms per eligible row = 46 mushrooms.

    for (var row = 3; row < 26; row++) {

        var chosenColumns = [];

        while (chosenColumns.length < 2) {
            var col = Math.floor(Math.random() * 32);

            if (chosenColumns.indexOf(col) === -1) {
                chosenColumns.push(col);
            }
        }

        for (var m = 0; m < chosenColumns.length; m++) {
            mushroomCells.add(row + "," + chosenColumns[m]);

            var x = chosenColumns[m] - 15.5;
            var z = row - 14.5;

            // Mushroom stem
            var stem = addEllipsoid(
                x, -0.16, z,
                0.13, 0.24, 0.13,
                [0.78, 0.68, 0.48],
                12
            );

            // Mushroom cap
            var cap = addEllipsoid(
                x, 0.13, z,
                0.34, 0.23, 0.34,
                [0.82, 0.12, 0.16],
                20
            );

            // Store mushroom health and visual references.
            mushrooms.set(row + "," + chosenColumns[m], {
                row: row,
                col: chosenColumns[m],
                hits: 0,
                poisoned: false,
                stem: stem,
                cap: cap,
                originalColor: [0.82, 0.12, 0.16]
            });
        }
    }

    // Centipede: 12 segments.
    for (var segment = 0; segment < 12; segment++) {

        var bodyColor =
            segment === 0
            ? [0.95, 0.55, 0.12]
            : [0.18, 0.72, 0.30];

        var col = initialHead.col - segment * initialDirection;
        var row = initialHead.row;

        var x = col - 15.5;
        var z = row - 14.5;

        addEllipsoid(x, 0.28, z, 0.43, 0.38, 0.43, bodyColor, 28);

        initialSegments.push(objects[objects.length - 1]);
        initialPath.push({ col: col, row: row });
    }

    // Register the original centipede.
    centipedes.push({
        segments: initialSegments,
        path: initialPath,
        head: initialHead,
        direction: initialDirection,
        verticalDirection: 1,
        stepDelay: 100,
        lastStep: 0,
        poisoned: false,
        poisonedDirection: 1
    });

    // Player bug blaster
    blasterBase = addEllipsoid(
        0, -0.12, 13.0,
        0.72, 0.25, 0.62,
        [0.18, 0.42, 0.88], 28
    );

    blasterBarrel = addEllipsoid(
        0, -0.02, 23.0,
        0.20, 0.20, 0.52,
        [0.30, 0.68, 1.0], 36
    );

    // Player projectile (hidden until fired)
    shotObject = addEllipsoid(
        0, 0.35, 1000,
        0.12, 0.35, 0.12,
        [1.0, 0.9, 0.15],
        32
    );

    // Spider (hidden until spawned)
    spiderObject = addEllipsoid(
        0, 0.25, 1000,
        0.65, 0.35, 0.65,
        [0.65, 0.15, 0.85],
        24
    );
    //registerDynamicEllipsoid(spiderObject);

    // Flea (hidden until spawned)
    fleaObject = addEllipsoid(
        0, 0.25, 1000,
        0.28, 0.35, 0.28,
        [0.25, 0.85, 0.35],
        24
    );
    //registerDynamicEllipsoid(fleaObject);

    // Scorpion (hidden until spawned)
    scorpionObject = addEllipsoid(
        0, 0.25, 1000,
        0.65, 0.30, 0.35,
        [0.90, 0.35, 0.12],
        24
    );
    //registerDynamicEllipsoid(scorpionObject);
    
    return objects;
}

function updateCentipede(centipede) {
    if (centipede.poisoned || centipede.segments.length === 1) {
        playSound("fastCentipede");
    } else {
        playSound("centipede");
    }

    var segments = centipede.segments;
    var path = centipede.path;

    // Single-segment centipedes move faster.
    if (centipede.poisoned) {
        centipede.stepDelay = 35;
    } else if (segments.length === 1) {
        centipede.stepDelay = 50;
    } else {
        centipede.stepDelay = 100;
    }

    if (segments.length === 0) return;

    var nextCol = centipede.head.col + centipede.direction;
    var nextRow = centipede.head.row;

    // Poisoned centipedes travel straight down.
    if (centipede.poisoned) {
        if (centipede.head.row >= 29) {
            centipede.poisoned = false;
        } else {
            centipede.head.row++;

            path.unshift({
                col: centipede.head.col,
                row: centipede.head.row
            });

            for (var i = 0; i < segments.length; i++) {
                var segment = segments[i];
                var position = path[i];

                if (!segment || !position) continue;

                vec3.set(
                    segment.translation,
                    position.col - 15.5 - segment.x,
                    0,
                    position.row - 14.5 - segment.z
                );
            }

            path.length = segments.length;
            return;
        }
    }

    var hitEdge = nextCol < 0 || nextCol >= 32;
    var nextCell = nextRow + "," + nextCol;
    var hitMushroom = !hitEdge && mushroomCells.has(nextCell);

    var mushroom = mushrooms.get(nextCell);

    if (mushroom && mushroom.poisoned) {
        centipede.poisoned = true;
        centipede.poisonedDirection = 1;
    }

    if (hitEdge || hitMushroom) {

        centipede.head.row += centipede.verticalDirection;
        centipede.direction *= -1;

        if (centipede.head.row >= 29) {
            centipede.head.row = 29;
            centipede.verticalDirection = -1;
        }

        if (centipede.head.row <= 0) {
            centipede.head.row = 0;
            centipede.verticalDirection = 1;
        }

        path.unshift({
            col: centipede.head.col,
            row: centipede.head.row
        });

        while (mushroomCells.has(
            centipede.head.row + "," + centipede.head.col
        )) {
            var skippedRow =
                centipede.head.row + centipede.verticalDirection;

            if (skippedRow < 0 || skippedRow >= 30) {
                centipede.verticalDirection *= -1;
                skippedRow =
                    centipede.head.row + centipede.verticalDirection;
            }

            centipede.head.row = skippedRow;

            path.unshift({
                col: centipede.head.col,
                row: centipede.head.row
            });
        }

    } else {
        centipede.head.col = nextCol;

        path.unshift({
            col: centipede.head.col,
            row: centipede.head.row
        });
    }

    for (var i = 0; i < segments.length; i++) {
        var segment = segments[i];

        if (!segment) continue;

        var position = path[i];
        if (!position) continue;

        var targetX = position.col - 15.5;
        var targetZ = position.row - 14.5;

        vec3.set(
            segment.translation,
            targetX - segment.x,
            0,
            targetZ - segment.z
        );
    }

    path.length = segments.length;
}

function updateBugBlaster(timestamp) {
    if (gameOver) return;
    if (!Number.isFinite(playerX)) playerX = 0;
    if (!Number.isFinite(playerZ)) playerZ = 13.0;
    if (!Number.isFinite(playerSpeed)) playerSpeed = 7.0;
    if (!Number.isFinite(lastPlayerUpdate)) lastPlayerUpdate = 0;
    // Calculate elapsed time.
    var dt = lastPlayerUpdate === 0
        ? 0
        : Math.min((timestamp - lastPlayerUpdate) / 1000, 0.05);

    lastPlayerUpdate = timestamp;

    // Calculate movement direction.
    var dx = 0;
    var dz = 0;

    if (playerKeys.ArrowLeft)  dx -= 1;
    if (playerKeys.ArrowRight) dx += 1;
    if (playerKeys.ArrowUp)    dz -= 1;
    if (playerKeys.ArrowDown)  dz += 1;

    // Normalize diagonal movement.
    var length = Math.sqrt(dx * dx + dz * dz);

    if (length > 0) {
        dx /= length;
        dz /= length;
    }

    // Keep the blaster inside the board and bottom six rows.
    function isBlocked(x, z) {
        for (var cell of mushroomCells) {
            var parts = cell.split(",");
            var row = Number(parts[0]);
            var col = Number(parts[1]);

            var mushroomX = col - 15.5;
            var mushroomZ = row - 14.5;

            if (
                Math.abs(x - mushroomX) < 1.06 &&
                Math.abs(z - mushroomZ) < 0.96
            ) {
                return true;
            }
        }

        return false;
    }

    // Test horizontal and vertical movement separately.
    var nextX = Math.max(-15.28, Math.min(15.28,
        playerX + dx * playerSpeed * dt));

    var nextZ = Math.max(10.12, Math.min(13.88,
        playerZ + dz * playerSpeed * dt));

    if (!isBlocked(nextX, playerZ)) {
        playerX = nextX;
    }

    if (!isBlocked(playerX, nextZ)) {
        playerZ = nextZ;
    }

    // Move both parts of the blaster together.
    vec3.set(
        blasterBase.translation,
        playerX - blasterBase.x,
        0,
        playerZ - blasterBase.z
    );

    vec3.set(
        blasterBarrel.translation,
        playerX - blasterBarrel.x,
        0,
        playerZ - blasterBarrel.z
    );

    // Check for collisions with all centipedes.
    for (var c = 0; c < centipedes.length; c++) {
        var centipede = centipedes[c];

        for (var i = 0; i < centipede.segments.length; i++) {
            var segment = centipede.segments[i];

            if (!segment) continue;

            var segmentX = segment.x + segment.translation[0];
            var segmentZ = segment.z + segment.translation[2];

            if (
                Math.abs(playerX - segmentX) < 0.85 &&
                Math.abs(playerZ - segmentZ) < 0.85
            ) {
                loseLife(timestamp);
                return;
            }
        }
    }
}

function loseLife(timestamp) {
    if (timestamp < playerInvulnerableUntil || gameOver) return;

    // Award 5 points for every damaged or poisoned mushroom.
    var bonusMushrooms = 0;

    for (var mushroom of mushrooms.values()) {
        if (mushroom.hits > 0 || mushroom.poisoned) {
            bonusMushrooms++;
        }
    }

    addScore(bonusMushrooms * 5);
    createExplosion(playerX, playerZ, [0.2, 0.5, 1.0]);
    playSound("death");
    lives--;

    console.log("Lives remaining:", lives);

    if (lives <= 0) {
        lives = 0;
        gameOver = true;
        console.log("GAME OVER");
        return;
    }

    resetAfterPlayerDeath(timestamp);
}

function createBugBlasterShot() {
    if (activeShot !== null || gameOver) {
        return;
    }

    activeShot = {
        x: playerX,
        z: playerZ - 0.8
    };

    vec3.set(
        shotObject.translation,
        activeShot.x - shotObject.x,
        0,
        activeShot.z - shotObject.z
    );

    lastShotUpdate = 0;
}

function updateBugBlasterShot(timestamp) {
    if (activeShot === null) {
        return;
    }

    var dt = lastShotUpdate === 0
        ? 0
        : Math.min((timestamp - lastShotUpdate) / 1000, 0.05);

    lastShotUpdate = timestamp;

    // Move the projectile toward the top of the board.
    activeShot.z -= shotSpeed * dt;

    // Check for mushroom collisions.
    for (var cell of mushrooms.keys()) {
        var mushroom = mushrooms.get(cell);

        var mushroomX = mushroom.col - 15.5;
        var mushroomZ = mushroom.row - 14.5;

        if (
            Math.abs(activeShot.x - mushroomX) < 0.40 &&
            Math.abs(activeShot.z - mushroomZ) < 0.50
        ) {
            hitMushroom(cell);

            activeShot = null;
            vec3.set(shotObject.translation, 0, 0, 1000);
            return;
        }
    }

    // Flea collision
    if (
        fleaActive &&
        Math.abs(activeShot.x - fleaX) < 0.55 &&
        Math.abs(activeShot.z - fleaZ) < 0.65
    ) {
        if (!fleaHit) {
            fleaHit = true;
            fleaSpeed *= 2;
        } else {
            addScore(200);
            createExplosion(fleaX, fleaZ, [0.2, 1.0, 0.4]);
            removeFlea();
        }
        playSound("enemyHit");
        activeShot = null;
        vec3.set(shotObject.translation, 0, 0, 1000);
        return;
    }

    // Scorpion collision
    if (
        scorpionActive &&
        Math.abs(activeShot.x - scorpionX) < 0.75 &&
        Math.abs(activeShot.z - scorpionZ) < 0.65
    ) {
        addScore(1000);
        createExplosion(scorpionX, scorpionZ, [1.0, 0.4, 0.1]);
        removeScorpion();
        playSound("enemyHit");
        activeShot = null;
        vec3.set(shotObject.translation, 0, 0, 1000);
        return;
    }

    // Spider collision
    if (
        spiderActive &&
        Math.abs(activeShot.x - spiderX) < 0.85 &&
        Math.abs(activeShot.z - spiderZ) < 0.85
    ) {
        var distance = Math.sqrt(
            Math.pow(spiderX - playerX, 2) +
            Math.pow(spiderZ - playerZ, 2)
        );

        if (distance > 12) {
            addScore(300);
        } else if (distance > 6) {
            addScore(600);
        } else {
            addScore(900);
        }
        createExplosion(spiderX, spiderZ, [0.8, 0.2, 1.0]);
        removeSpider();
        playSound("enemyHit");
        activeShot = null;
        vec3.set(shotObject.translation, 0, 0, 1000);
        return;
    }

    // Check for centipede collisions.
    for (var c = 0; c < centipedes.length; c++) {
        var centipede = centipedes[c];

        for (var i = 0; i < centipede.segments.length; i++) {
            var segment = centipede.segments[i];

            if (!segment) continue;

            var segmentX = segment.x + segment.translation[0];
            var segmentZ = segment.z + segment.translation[2];

            if (
                Math.abs(activeShot.x - segmentX) < 0.50 &&
                Math.abs(activeShot.z - segmentZ) < 0.50
            ) {
                createExplosion(
                    activeShot.x,
                    activeShot.z,
                    [0.2, 1.0, 0.3]
                );
                destroyCentipedeSegment(c, i);
                playSound("enemyHit");
                activeShot = null;
                vec3.set(shotObject.translation, 0, 0, 1000);
                return;
            }
        }
    }

    // Remove the shot when it leaves the playing field.
    if (activeShot.z < -15) {
        activeShot = null;
        vec3.set(shotObject.translation, 0, 0, 1000);
        return;
    }

    // Update projectile position.
    vec3.set(
        shotObject.translation,
        activeShot.x - shotObject.x,
        0,
        activeShot.z - shotObject.z
    );
}

function hitMushroom(cell) {
    var mushroom = mushrooms.get(cell);

    if (!mushroom) {
        return;
    }

    mushroom.hits++;

    // Change the cap color based on damage.
    var colors = [
        [0.82, 0.12, 0.16], // Original
        [0.95, 0.48, 0.12], // One hit
        [0.95, 0.78, 0.12], // Two hits
        [0.55, 0.35, 0.15]  // Three hits
    ];

    if (mushroom.hits >= 4) {
        addScore(1);
        // Hide the mushroom after four hits.
        vec3.set(mushroom.stem.translation, 0, 0, 1000);
        vec3.set(mushroom.cap.translation, 0, 0, 1000);

        mushrooms.delete(cell);
        mushroomCells.delete(cell);
    } else {
        mushroom.cap.diffuse = colors[mushroom.hits];
        mushroom.cap.ambient = [
            colors[mushroom.hits][0] * 0.38,
            colors[mushroom.hits][1] * 0.38,
            colors[mushroom.hits][2] * 0.38
        ];
    }
}

function destroyCentipedeSegment(centipedeIndex, segmentIndex) {

    var centipede = centipedes[centipedeIndex];
    if (!centipede) return;

    var segment = centipede.segments[segmentIndex];
    if (!segment) return;

    // Get the destroyed segment's grid position.
    var segmentX = segment.x + segment.translation[0];
    var segmentZ = segment.z + segment.translation[2];

    var col = Math.round(segmentX + 15.5);
    var row = Math.round(segmentZ + 14.5);

    if (segmentIndex === 0) {
        addScore(100); // Head
    } else {
        addScore(10);  // Body
    }
    // Hide the destroyed segment.
    vec3.set(segment.translation, 0, 0, 1000);

    // Turn it into a mushroom.
    createMushroomAt(col, row);

    // HEAD HIT
    if (segmentIndex === 0) {

        centipede.segments.shift();
        centipede.path.shift();

        if (centipede.segments.length === 0) {
            centipedes.splice(centipedeIndex, 1);
            return;
        }

        centipede.head = {
            col: centipede.path[0].col,
            row: centipede.path[0].row
        };

        var newHead = centipede.segments[0];

        newHead.diffuse = [0.95, 0.55, 0.12];
        newHead.ambient = [0.361, 0.209, 0.046];

        return;
    }

    // MIDDLE SEGMENT HIT
    // Everything behind the destroyed segment becomes another centipede.
    var newSegments = centipede.segments.splice(segmentIndex + 1);
    var newPath = centipede.path.splice(segmentIndex + 1);

    // Remove the destroyed segment from the original chain.
    centipede.segments.splice(segmentIndex, 1);
    centipede.path.splice(segmentIndex, 1);

    // Create the new chain if segments remain behind the hit.
    if (newSegments.length > 0) {

        var newHead = newSegments[0];

        newHead.diffuse = [0.95, 0.55, 0.12];
        newHead.ambient = [0.361, 0.209, 0.046];

        centipedes.push({
            segments: newSegments,
            path: newPath,
            head: {
                col: newPath[0].col,
                row: newPath[0].row
            },
            direction: -centipede.direction,
            verticalDirection: centipede.verticalDirection,
            stepDelay: newSegments.length === 1 ? 50 : 100,
            lastStep: centipede.lastStep,
            poisoned: centipede.poisoned,
            poisonedDirection: centipede.poisonedDirection
        });
    }

    // If the original chain has no segments left, remove it.
    if (centipede.segments.length === 0) {
        centipedes.splice(centipedeIndex, 1);
    }
}

function createMushroomAt(col, row) {
    var cell = row + "," + col;

    // Don't create a mushroom where one already exists.
    if (mushrooms.has(cell)) return;

    var x = col - 15.5;
    var z = row - 14.5;

    var stem = addEllipsoid(
        x, -0.16, z,
        0.13, 0.24, 0.13,
        [0.78, 0.68, 0.48],
        12
    );

    var cap = addEllipsoid(
        x, 0.13, z,
        0.34, 0.23, 0.34,
        [0.82, 0.12, 0.16],
        20
    );

    // Register both new ellipsoids with the renderer.
    registerDynamicEllipsoid(stem);
    registerDynamicEllipsoid(cap);

    mushrooms.set(cell, {
        row: row,
        col: col,
        hits: 0,
        poisoned: false,
        stem: stem,
        cap: cap,
        originalColor: [0.82, 0.12, 0.16]
    });

    mushroomCells.add(cell);
}

function spawnSpider() {
    if (spiderActive || spiderSpawnedThisLevel) return;

    spiderActive = true;
    spiderSpawnedThisLevel = true;

    playSound("spider");

    // Start on a random side.
    spiderX = Math.random() < 0.5 ? -16 : 16;
    spiderZ = 7 + Math.random() * 5;

    // Create a random polyline in the bottom third.
    spiderPath = [];
    spiderPathIndex = 0;

    for (var i = 0; i < 8; i++) {
        spiderPath.push({
            x: -16 + Math.random() * 32,
            z: 5 + Math.random() * 9
        });
    }

    vec3.set(
        spiderObject.translation,
        spiderX - spiderObject.x,
        0,
        spiderZ - spiderObject.z
    );
}

function updateSpider(timestamp) {
    if (!spiderActive) return;

    var dt = lastSpiderUpdate === 0
        ? 0
        : Math.min((timestamp - lastSpiderUpdate) / 1000, 0.05);

    lastSpiderUpdate = timestamp;

    var target = spiderPath[spiderPathIndex];

    if (!target) {
        removeSpider();
        return;
    }

    var dx = target.x - spiderX;
    var dz = target.z - spiderZ;

    var distance = Math.sqrt(dx * dx + dz * dz);

    if (distance < 0.25) {
        spiderPathIndex++;

        if (spiderPathIndex >= spiderPath.length) {
            removeSpider();
        }

        return;
    }

    spiderX += (dx / distance) * spiderSpeed * dt;
    spiderZ += (dz / distance) * spiderSpeed * dt;

    vec3.set(
        spiderObject.translation,
        spiderX - spiderObject.x,
        0,
        spiderZ - spiderObject.z
    );

    // Eat mushrooms that the spider touches.
    for (var cell of mushrooms.keys()) {
        var mushroom = mushrooms.get(cell);

        var mushroomX = mushroom.col - 15.5;
        var mushroomZ = mushroom.row - 14.5;

        if (
            Math.abs(spiderX - mushroomX) < 0.75 &&
            Math.abs(spiderZ - mushroomZ) < 0.75
        ) {
            vec3.set(mushroom.stem.translation, 0, 0, 1000);
            vec3.set(mushroom.cap.translation, 0, 0, 1000);

            mushrooms.delete(cell);
            mushroomCells.delete(cell);
        }
    }

    // Spider collision with the Bug Blaster.
    if (
        Math.abs(spiderX - playerX) < 1.0 &&
        Math.abs(spiderZ - playerZ) < 1.0
    ) {
        loseLife(timestamp);
    }
}

function removeSpider() {
    spiderActive = false;
    lastSpiderUpdate = 0;

    vec3.set(
        spiderObject.translation,
        0, 0, 1000
    );
}

function spawnFlea() {
    if (fleaActive || currentLevel < 2 || gameOver) return;

    // Choose a column between 1 and 30.
    var col = 1 + Math.floor(Math.random() * 30);

    fleaX = col - 15.5;
    fleaZ = -14.5;

    fleaHit = false;
    fleaSpeed = 12.0;
    lastFleaUpdate = 0;
    fleaActive = true;

    playSound("flea");

    vec3.set(
        fleaObject.translation,
        fleaX - fleaObject.x,
        0,
        fleaZ - fleaObject.z
    );
}

function updateFlea(timestamp) {
    if (!fleaActive) return;

    var dt = lastFleaUpdate === 0
        ? 0
        : Math.min((timestamp - lastFleaUpdate) / 1000, 0.05);

    lastFleaUpdate = timestamp;

    var previousRow = Math.floor(fleaZ + 14.5);

    fleaZ += fleaSpeed * dt;

    var currentRow = Math.floor(fleaZ + 14.5);

    // Drop at most one mushroom per row.
    if (currentRow > previousRow && currentRow < 29) {
        var col = Math.round(fleaX + 15.5);
        var cell = currentRow + "," + col;

        if (!mushrooms.has(cell) && Math.random() < fleaDropChance) {
            createMushroomAt(col, currentRow);
        }
    }

    vec3.set(
        fleaObject.translation,
        fleaX - fleaObject.x,
        0,
        fleaZ - fleaObject.z
    );

    // Remove flea after it reaches the bottom.
    if (fleaZ >= 14.5) {
        removeFlea();
    }
}

function removeFlea() {
    fleaActive = false;
    lastFleaUpdate = 0;

    vec3.set(
        fleaObject.translation,
        0, 0, 1000
    );
}

function countPlayerZoneMushrooms() {
    var count = 0;

    for (var mushroom of mushrooms.values()) {
        if (mushroom.row >= 24 && mushroom.row <= 29) {
            count++;
        }
    }

    return count;
}

function spawnScorpion() {
    if (scorpionActive || currentLevel < 2 || gameOver) return;

    scorpionDirection = Math.random() < 0.5 ? 1 : -1;

    scorpionX = scorpionDirection === 1 ? -16 : 16;

    // Choose a random row in the top half.
    var row = 3 + Math.floor(Math.random() * 12);
    scorpionZ = row - 14.5;

    scorpionSpeed = 7.0 + (currentLevel - 2) * 0.75;
    lastScorpionUpdate = 0;
    scorpionActive = true;

    playSound("scorpion");

    vec3.set(
        scorpionObject.translation,
        scorpionX - scorpionObject.x,
        0,
        scorpionZ - scorpionObject.z
    );
}

function updateScorpion(timestamp) {
    if (!scorpionActive) return;

    var dt = lastScorpionUpdate === 0
        ? 0
        : Math.min((timestamp - lastScorpionUpdate) / 1000, 0.05);

    lastScorpionUpdate = timestamp;

    scorpionX += scorpionDirection * scorpionSpeed * dt;

    vec3.set(
        scorpionObject.translation,
        scorpionX - scorpionObject.x,
        0,
        scorpionZ - scorpionObject.z
    );

    // Poison mushrooms the scorpion crosses.
    for (var cell of mushrooms.keys()) {
        var mushroom = mushrooms.get(cell);
        var mushroomX = mushroom.col - 15.5;

        if (
            Math.abs(scorpionX - mushroomX) < 0.55 &&
            Math.abs(scorpionZ - (mushroom.row - 14.5)) < 0.5
        ) {
            mushroom.poisoned = true;
            mushroom.cap.diffuse = [0.55, 0.15, 0.75];
            mushroom.cap.ambient = [0.21, 0.057, 0.285];
        }
    }

    // Remove scorpion after it crosses the field.
    if (scorpionX < -17 || scorpionX > 17) {
        removeScorpion();
    }
}

function removeScorpion() {
    scorpionActive = false;
    lastScorpionUpdate = 0;

    vec3.set(
        scorpionObject.translation,
        0, 0, 1000
    );
}

function createCentipedeParts(level) {
    centipedes = [];

    var soloCount = level - 1;
    var chainCount = 13 - level;

    // Positions for solitary heads.
    var soloStarts = [
        { col: 4, row: 0 },
        { col: 28, row: 1 }
    ];

    // Create the solitary, fast-moving heads.
    for (var i = 0; i < soloCount; i++) {
        var start = soloStarts[i];
        var direction = Math.random() < 0.5 ? -1 : 1;

        var head = addEllipsoid(
            start.col - 15.5,
            0.28,
            start.row - 14.5,
            0.43, 0.38, 0.43,
            [0.95, 0.55, 0.12],
            28
        );

        registerDynamicEllipsoid(head);

        centipedes.push({
            segments: [head],
            path: [{ col: start.col, row: start.row }],
            head: { col: start.col, row: start.row },
            direction: direction,
            verticalDirection: 1,
            stepDelay: 50,
            lastStep: 0,
            poisoned: false,
            poisonedDirection: 1
        });
    }

    // Create the remaining connected centipede.
    var chainHead = { col: 16, row: 2 };
    var chainDirection = Math.random() < 0.5 ? -1 : 1;

    var segments = [];
    var path = [];

    for (var j = 0; j < chainCount; j++) {
        var col = chainHead.col - j * chainDirection;
        var row = chainHead.row;

        var segment = addEllipsoid(
            col - 15.5,
            0.28,
            row - 14.5,
            0.43, 0.38, 0.43,
            j === 0
                ? [0.95, 0.55, 0.12]
                : [0.18, 0.72, 0.30],
            28
        );

        registerDynamicEllipsoid(segment);

        segments.push(segment);
        path.push({ col: col, row: row });
    }

    centipedes.push({
        segments: segments,
        path: path,
        head: chainHead,
        direction: chainDirection,
        verticalDirection: 1,
        stepDelay: 100,
        lastStep: 0,
        poisoned: false,
        poisonedDirection: 1
    });
}

function changeLevelColors(level) {
    var colors = [
        [0.82, 0.12, 0.16], // Level 1
        [0.15, 0.45, 0.90], // Level 2
        [0.85, 0.65, 0.12]  // Level 3
    ];

    var color = colors[(level - 1) % colors.length];

    // Change every mushroom without changing its health or poison status.
    for (var mushroom of mushrooms.values()) {
        var mushroomColor = mushroom.poisoned
            ? [color[0] * 0.55, color[1] * 0.35, Math.min(1, color[2] + 0.35)]
            : color;

        mushroom.cap.diffuse = mushroomColor;
        mushroom.cap.ambient = [
            mushroomColor[0] * 0.38,
            mushroomColor[1] * 0.38,
            mushroomColor[2] * 0.38
        ];
    }

    // Change special enemy colors without moving or removing them.
    var enemyColors = [
        [0.65, 0.15, 0.85],
        [0.15, 0.85, 0.85],
        [0.95, 0.65, 0.15]
    ];

    var enemyColor = enemyColors[(level - 1) % enemyColors.length];

    var enemies = [spiderObject, fleaObject, scorpionObject];

    for (var enemy of enemies) {
        enemy.diffuse = enemyColor;
        enemy.ambient = [
            enemyColor[0] * 0.38,
            enemyColor[1] * 0.38,
            enemyColor[2] * 0.38
        ];
    }
}

function checkLevelComplete(timestamp) {
    if (centipedes.length === 0 && !levelTransition && !gameOver) {
        levelTransition = true;
        levelTransitionStart = timestamp;
    }

    if (
        levelTransition &&
        timestamp - levelTransitionStart >= 2000
    ) {
        currentLevel++;

        changeLevelColors(currentLevel);
        createCentipedeParts(currentLevel);

        spiderSpawnedThisLevel = false;

        levelTransition = false;

        console.log("Level:", currentLevel);
    }
}

function addScore(points) {
    score += points;

    console.log("Score:", score);

    // Award an extra life for every 12,000 points.
    while (score >= nextExtraLifeScore) {
        lives++;
        playSound("extraLife");
        nextExtraLifeScore += 12000;

        console.log("Extra life! Lives:", lives);
    }
}

function regenerateMushrooms(timestamp) {
    if (regeneratingMushrooms.length === 0) return;

    if (timestamp - lastMushroomRegeneration < 150) return;

    lastMushroomRegeneration = timestamp;

    var mushroom = regeneratingMushrooms.shift();
    playSound("regenerate");
    mushroom.hits = 0;
    mushroom.poisoned = false;

    mushroom.cap.diffuse = mushroom.originalColor;
    mushroom.cap.ambient = [
        mushroom.originalColor[0] * 0.38,
        mushroom.originalColor[1] * 0.38,
        mushroom.originalColor[2] * 0.38
    ];
}

function resetAfterPlayerDeath(timestamp) {
    // Remove all special enemies.
    removeSpider();
    removeFlea();
    removeScorpion();

    // Reset all damaged mushrooms.
    regeneratingMushrooms = [];

    for (var mushroom of mushrooms.values()) {
        if (mushroom.hits > 0 || mushroom.poisoned) {
            regeneratingMushrooms.push(mushroom);
        }
    }

    lastMushroomRegeneration = timestamp;

    // Move surviving centipedes back to the top.
    for (var centipede of centipedes) {
        centipede.head.row = 0;
        centipede.direction = Math.random() < 0.5 ? -1 : 1;
        centipede.verticalDirection = 1;
        centipede.poisoned = false;

        centipede.path = [];

        for (var i = 0; i < centipede.segments.length; i++) {
            var segment = centipede.segments[i];

            var col = centipede.head.col - i * centipede.direction;

            centipede.path.push({ col: col, row: 0 });

            vec3.set(
                segment.translation,
                col - 15.5 - segment.x,
                0,
                -14.5 - segment.z
            );
        }
    }

    // Reset player position.
    playerX = 0;
    playerZ = 13.0;

    vec3.set(
        blasterBase.translation,
        playerX - blasterBase.x,
        0,
        playerZ - blasterBase.z
    );

    vec3.set(
        blasterBarrel.translation,
        playerX - blasterBarrel.x,
        0,
        playerZ - blasterBarrel.z
    );

    // Remove any active projectile.
    activeShot = null;
    vec3.set(shotObject.translation, 0, 0, 1000);

    playerInvulnerableUntil = timestamp + 1500;
}

function initializeAudio() {
    if (!audioContext) {
        audioContext = new (window.AudioContext || window.webkitAudioContext)();
    }

    if (audioContext.state === "suspended") {
        audioContext.resume();
    }
}

function playTone(frequency, duration, type, volume, delay) {
    if (!soundEnabled || !audioContext) return;

    var oscillator = audioContext.createOscillator();
    var gain = audioContext.createGain();

    var startTime = audioContext.currentTime + (delay || 0);

    oscillator.type = type || "square";
    oscillator.frequency.setValueAtTime(frequency, startTime);

    gain.gain.setValueAtTime(volume || 0.08, startTime);
    gain.gain.exponentialRampToValueAtTime(
        0.001,
        startTime + duration
    );

    oscillator.connect(gain);
    gain.connect(audioContext.destination);

    oscillator.start(startTime);
    oscillator.stop(startTime + duration);
}

function playSound(name) {
    if (!audioContext || !soundEnabled) return;

    switch (name) {
        case "fire":
            playTone(700, 0.08, "square", 0.07);
            playTone(400, 0.10, "square", 0.05, 0.06);
            break;

        case "centipede":
            playTone(180, 0.07, "square", 0.035);
            break;

        case "fastCentipede":
            playTone(300, 0.045, "square", 0.04);
            break;

        case "spider":
            playTone(110, 0.15, "triangle", 0.035);
            break;

        case "flea":
            playTone(650, 0.08, "sawtooth", 0.04);
            break;

        case "scorpion":
            playTone(240, 0.10, "sawtooth", 0.035);
            break;

        case "enemyHit":
            playTone(180, 0.12, "sawtooth", 0.08);
            playTone(90, 0.18, "square", 0.06, 0.08);
            break;

        case "death":
            playTone(300, 0.25, "sawtooth", 0.08);
            playTone(150, 0.35, "sawtooth", 0.07, 0.20);
            break;

        case "regenerate":
            playTone(500, 0.08, "sine", 0.035);
            playTone(700, 0.10, "sine", 0.035, 0.08);
            break;

        case "extraLife":
            playTone(500, 0.12, "square", 0.06);
            playTone(700, 0.12, "square", 0.06, 0.12);
            playTone(1000, 0.20, "square", 0.06, 0.24);
            break;
    }
}

function createExplosion(x, z, color) {
    var particles = [];

    for (var i = 0; i < 8; i++) {
        var angle = (Math.PI * 2 * i) / 8;
        var speed = 2.0 + Math.random() * 3.0;

        var particle = addEllipsoid(
            x, 0.35, z,
            0.12, 0.12, 0.12,
            color || explosionColors[
                Math.floor(Math.random() * explosionColors.length)
            ],
            12
        );

        registerDynamicEllipsoid(particle);

        particles.push({
            object: particle,
            vx: Math.cos(angle) * speed,
            vz: Math.sin(angle) * speed
        });
    }

    explosions.push({
        particles: particles,
        startTime: null,
        duration: 350
    });
}

function updateExplosions(timestamp) {
    for (var i = explosions.length - 1; i >= 0; i--) {
        var explosion = explosions[i];

        if (explosion.startTime === null) {
            explosion.startTime = timestamp;
        }

        var elapsed = timestamp - explosion.startTime;
        var progress = Math.min(elapsed / explosion.duration, 1);

        for (var p of explosion.particles) {
            var particle = p.object;

            particle.translation[0] += p.vx * 0.016;
            particle.translation[2] += p.vz * 0.016;

            var scale = 1 - progress;
            particle.a = 0.12 * scale;
            particle.b = 0.12 * scale;
            particle.c = 0.12 * scale;
        }

        if (progress >= 1) {
            for (var p of explosion.particles) {
                vec3.set(p.object.translation, 0, 0, 1000);
            }

            explosions.splice(i, 1);
        }
    }
}

function registerDynamicEllipsoid(ellipsoid) {

    // Initialize transformations.
    ellipsoid.on = false;
    ellipsoid.translation = vec3.fromValues(0, 0, 0);
    ellipsoid.xAxis = vec3.fromValues(1, 0, 0);
    ellipsoid.yAxis = vec3.fromValues(0, 1, 0);
    ellipsoid.center = vec3.fromValues(
        ellipsoid.x,
        ellipsoid.y,
        ellipsoid.z
    );

    // Generate ellipsoid geometry.
    var model = makeEllipsoid(ellipsoid, 32);

    // Create vertex buffer.
    var vertexBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffer);
    gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array(model.vertices),
        gl.STATIC_DRAW
    );
    vertexBuffers.push(vertexBuffer);

    // Create normal buffer.
    var normalBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, normalBuffer);
    gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array(model.normals),
        gl.STATIC_DRAW
    );
    normalBuffers.push(normalBuffer);

    // Store triangle count.
    triSetSizes.push(model.triangles.length);

    // Create triangle index buffer.
    var triangleBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, triangleBuffer);
    gl.bufferData(
        gl.ELEMENT_ARRAY_BUFFER,
        new Uint16Array(model.triangles),
        gl.STATIC_DRAW
    );
    triangleBuffers.push(triangleBuffer);

    if (!inputEllipsoids.includes(ellipsoid)) {
        inputEllipsoids.push(ellipsoid);
    }
    // Update the number of rendered ellipsoids.
    numEllipsoids++;
}

// make an ellipsoid, with numLongSteps longitudes.
// start with a sphere of radius 1 at origin
// Returns verts, tris and normals.
function makeEllipsoid(currEllipsoid,numLongSteps) {
    
    try {
        if (numLongSteps % 2 != 0)
            throw "in makeSphere: uneven number of longitude steps!";
        else if (numLongSteps < 4)
            throw "in makeSphere: number of longitude steps too small!";
        else { // good number longitude steps
        
            console.log("ellipsoid xyz: " + currEllipsoid.x + " " + currEllipsoid.y + " " + currEllipsoid.z);
            
            // make vertices
            var ellipsoidVertices = [0,-1,0]; // vertices to return, init to south pole
            var angleIncr = (Math.PI+Math.PI) / numLongSteps; // angular increment 
            var latLimitAngle = angleIncr * (Math.floor(numLongSteps/4)-1); // start/end lat angle
            var latRadius, latY; // radius and Y at current latitude
            for (var latAngle=-latLimitAngle; latAngle<=latLimitAngle; latAngle+=angleIncr) {
                latRadius = Math.cos(latAngle); // radius of current latitude
                latY = Math.sin(latAngle); // height at current latitude
                for (var longAngle=0; longAngle<2*Math.PI; longAngle+=angleIncr) // for each long
                    ellipsoidVertices.push(latRadius*Math.sin(longAngle),latY,latRadius*Math.cos(longAngle));
            } // end for each latitude
            ellipsoidVertices.push(0,1,0); // add north pole
            ellipsoidVertices = ellipsoidVertices.map(function(val,idx) { // position and scale ellipsoid
                switch (idx % 3) {
                    case 0: // x
                        return(val*currEllipsoid.a+currEllipsoid.x);
                    case 1: // y
                        return(val*currEllipsoid.b+currEllipsoid.y);
                    case 2: // z
                        return(val*currEllipsoid.c+currEllipsoid.z);
                } // end switch
            }); 

            // make normals using the ellipsoid gradient equation
            // resulting normals are unnormalized: we rely on shaders to normalize
            var ellipsoidNormals = ellipsoidVertices.slice(); // start with a copy of the transformed verts
            ellipsoidNormals = ellipsoidNormals.map(function(val,idx) { // calculate each normal
                switch (idx % 3) {
                    case 0: // x
                        return(2/(currEllipsoid.a*currEllipsoid.a) * (val-currEllipsoid.x));
                    case 1: // y
                        return(2/(currEllipsoid.b*currEllipsoid.b) * (val-currEllipsoid.y));
                    case 2: // z
                        return(2/(currEllipsoid.c*currEllipsoid.c) * (val-currEllipsoid.z));
                } // end switch
            }); 
            
            // make triangles, from south pole to middle latitudes to north pole
            var ellipsoidTriangles = []; // triangles to return
            for (var whichLong=1; whichLong<numLongSteps; whichLong++) // south pole
                ellipsoidTriangles.push(0,whichLong,whichLong+1);
            ellipsoidTriangles.push(0,numLongSteps,1); // longitude wrap tri
            var llVertex; // lower left vertex in the current quad
            for (var whichLat=0; whichLat<(numLongSteps/2 - 2); whichLat++) { // middle lats
                for (var whichLong=0; whichLong<numLongSteps-1; whichLong++) {
                    llVertex = whichLat*numLongSteps + whichLong + 1;
                    ellipsoidTriangles.push(llVertex,llVertex+numLongSteps,llVertex+numLongSteps+1);
                    ellipsoidTriangles.push(llVertex,llVertex+numLongSteps+1,llVertex+1);
                } // end for each longitude
                ellipsoidTriangles.push(llVertex+1,llVertex+numLongSteps+1,llVertex+2);
                ellipsoidTriangles.push(llVertex+1,llVertex+2,llVertex-numLongSteps+2);
            } // end for each latitude
            for (var whichLong=llVertex+2; whichLong<llVertex+numLongSteps+1; whichLong++) // north pole
                ellipsoidTriangles.push(whichLong,ellipsoidVertices.length/3-1,whichLong+1);
            ellipsoidTriangles.push(ellipsoidVertices.length/3-2,ellipsoidVertices.length/3-1,
                                    ellipsoidVertices.length/3-numLongSteps-1); // longitude wrap
        } // end if good number longitude steps
        return({vertices:ellipsoidVertices, normals:ellipsoidNormals, triangles:ellipsoidTriangles});
    } // end try
    
    catch(e) {
        console.log(e);
    } // end catch
} // end make ellipsoid

// read models in, load them into webgl buffers
function loadModels() {
    lightMapTexture = loadTexture("https://ncsucgclass.github.io/prog4/lightmap.gif");
    const CUSTOM_TRIANGLES_URL =
        "https://raw.githubusercontent.com/cpcervan/CSC_461_prog3_json/refs/heads/main/triangles.json";
        
    var inputURL = USE_LOCAL_FILE
        ? CUSTOM_TRIANGLES_URL
        : INPUT_TRIANGLES_URL;

    inputTriangles = getJSONFile(inputURL,"triangles"); // read in the triangle data

    try {
        if (inputTriangles == String.null)
            throw "Unable to load triangles file!";
        else {
            var whichSetVert; // index of vertex in current triangle set
            var whichSetTri; // index of triangle in current triangle set
            var vtxToAdd; // vtx coords to add to the coord array
            var normToAdd; // vtx normal to add to the coord array
            var triToAdd; // tri indices to add to the index array
            var maxCorner = vec3.fromValues(Number.MIN_VALUE,Number.MIN_VALUE,Number.MIN_VALUE); // bbox corner
            var minCorner = vec3.fromValues(Number.MAX_VALUE,Number.MAX_VALUE,Number.MAX_VALUE); // other corner
        
            // process each triangle set to load webgl vertex and triangle buffers
            numTriangleSets = inputTriangles.length; // remember how many tri sets
            for (var whichSet=0; whichSet<numTriangleSets; whichSet++) { // for each tri set
                
                // set up hilighting, modeling translation and rotation
                inputTriangles[whichSet].center = vec3.fromValues(0,0,0);  // center point of tri set
                inputTriangles[whichSet].on = false; // not highlighted
                inputTriangles[whichSet].translation = vec3.fromValues(0,0,0); // no translation
                inputTriangles[whichSet].xAxis = vec3.fromValues(1,0,0); // model X axis
                inputTriangles[whichSet].yAxis = vec3.fromValues(0,1,0); // model Y axis 

                // set up the vertex and normal arrays, define model center and axes
                inputTriangles[whichSet].glVertices = []; // flat coord list for webgl
                inputTriangles[whichSet].glNormals = []; // flat normal list for webgl
                var numVerts = inputTriangles[whichSet].vertices.length; // num vertices in tri set
                for (whichSetVert=0; whichSetVert<numVerts; whichSetVert++) { // verts in set
                    vtxToAdd = inputTriangles[whichSet].vertices[whichSetVert]; // get vertex to add
                    normToAdd = inputTriangles[whichSet].normals[whichSetVert]; // get normal to add
                    inputTriangles[whichSet].glVertices.push(vtxToAdd[0],vtxToAdd[1],vtxToAdd[2]); // put coords in set coord list
                    inputTriangles[whichSet].glNormals.push(normToAdd[0],normToAdd[1],normToAdd[2]); // put normal in set coord list
                    vec3.max(maxCorner,maxCorner,vtxToAdd); // update world bounding box corner maxima
                    vec3.min(minCorner,minCorner,vtxToAdd); // update world bounding box corner minima
                    vec3.add(inputTriangles[whichSet].center,inputTriangles[whichSet].center,vtxToAdd); // add to ctr sum
                } // end for vertices in set
                vec3.scale(inputTriangles[whichSet].center,inputTriangles[whichSet].center,1/numVerts); // avg ctr sum

                // send the vertex coords and normals to webGL
                vertexBuffers[whichSet] = gl.createBuffer(); // init empty webgl set vertex coord buffer
                gl.bindBuffer(gl.ARRAY_BUFFER,vertexBuffers[whichSet]); // activate that buffer
                gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(inputTriangles[whichSet].glVertices),gl.STATIC_DRAW); // data in
                normalBuffers[whichSet] = gl.createBuffer(); // init empty webgl set normal component buffer
                gl.bindBuffer(gl.ARRAY_BUFFER,normalBuffers[whichSet]); // activate that buffer
                gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(inputTriangles[whichSet].glNormals),gl.STATIC_DRAW); // data in
                uvBuffers[whichSet] = gl.createBuffer();
                gl.bindBuffer(gl.ARRAY_BUFFER, uvBuffers[whichSet]);
                var setUVs = inputTriangles[whichSet].uvs
                    ? inputTriangles[whichSet].uvs.flat()
                    : new Array(numVerts * 2).fill(0);
                gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(setUVs), gl.STATIC_DRAW);
                
                // set up the triangle index array, adjusting indices across sets
                inputTriangles[whichSet].glTriangles = []; // flat index list for webgl
                triSetSizes[whichSet] = inputTriangles[whichSet].triangles.length; // number of tris in this set
                for (whichSetTri=0; whichSetTri<triSetSizes[whichSet]; whichSetTri++) {
                    triToAdd = inputTriangles[whichSet].triangles[whichSetTri]; // get tri to add
                    inputTriangles[whichSet].glTriangles.push(triToAdd[0],triToAdd[1],triToAdd[2]); // put indices in set list
                } // end for triangles in set

                // send the triangle indices to webGL
                triangleBuffers.push(gl.createBuffer()); // init empty triangle index buffer
                gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, triangleBuffers[whichSet]); // activate that buffer
                gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(inputTriangles[whichSet].glTriangles),gl.STATIC_DRAW); // data in

                textures[whichSet] = loadTexture("https://ncsucgclass.github.io/prog4/" + inputTriangles[whichSet].material.texture);
            } // end for each triangle set 
        
            inputEllipsoids = makeCentipedeScene();; // read in the ellipsoids
            console.log("Blaster base:", blasterBase);
            console.log("Blaster barrel:", blasterBarrel);
            console.log("Total ellipsoids:", inputEllipsoids.length);

            if (inputEllipsoids == String.null)
                throw "Unable to load ellipsoids file!";
            else {
                
                // init ellipsoid highlighting, translation and rotation; update bbox
                var ellipsoid; // current ellipsoid
                var ellipsoidModel; // current ellipsoid triangular model
                var temp = vec3.create(); // an intermediate vec3
                var minXYZ = vec3.create(), maxXYZ = vec3.create();  // min/max xyz from ellipsoid
                numEllipsoids = inputEllipsoids.length; // remember how many ellipsoids
                for (var whichEllipsoid=0; whichEllipsoid<numEllipsoids; whichEllipsoid++) {
                    
                    // set up various stats and transforms for this ellipsoid
                    ellipsoid = inputEllipsoids[whichEllipsoid];
                    ellipsoid.on = false; // ellipsoids begin without highlight
                    ellipsoid.translation = vec3.fromValues(0,0,0); // ellipsoids begin without translation
                    ellipsoid.xAxis = vec3.fromValues(1,0,0); // ellipsoid X axis
                    ellipsoid.yAxis = vec3.fromValues(0,1,0); // ellipsoid Y axis 
                    ellipsoid.center = vec3.fromValues(ellipsoid.x,ellipsoid.y,ellipsoid.z); // locate ellipsoid ctr
                    vec3.set(minXYZ,ellipsoid.x-ellipsoid.a,ellipsoid.y-ellipsoid.b,ellipsoid.z-ellipsoid.c); 
                    vec3.set(maxXYZ,ellipsoid.x+ellipsoid.a,ellipsoid.y+ellipsoid.b,ellipsoid.z+ellipsoid.c); 
                    vec3.min(minCorner,minCorner,minXYZ); // update world bbox min corner
                    vec3.max(maxCorner,maxCorner,maxXYZ); // update world bbox max corner

                    // make the ellipsoid model
                    ellipsoidModel = makeEllipsoid(ellipsoid,32);
    
                    // send the ellipsoid vertex coords and normals to webGL
                    vertexBuffers.push(gl.createBuffer()); // init empty webgl ellipsoid vertex coord buffer
                    gl.bindBuffer(gl.ARRAY_BUFFER,vertexBuffers[vertexBuffers.length-1]); // activate that buffer
                    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(ellipsoidModel.vertices),gl.STATIC_DRAW); // data in
                    normalBuffers.push(gl.createBuffer()); // init empty webgl ellipsoid vertex normal buffer
                    gl.bindBuffer(gl.ARRAY_BUFFER,normalBuffers[normalBuffers.length-1]); // activate that buffer
                    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(ellipsoidModel.normals),gl.STATIC_DRAW); // data in
        
                    triSetSizes.push(ellipsoidModel.triangles.length);
    
                    // send the triangle indices to webGL
                    triangleBuffers.push(gl.createBuffer()); // init empty triangle index buffer
                    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, triangleBuffers[triangleBuffers.length-1]); // activate that buffer
                    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(ellipsoidModel.triangles),gl.STATIC_DRAW); // data in
                } // end for each ellipsoid
                
                viewDelta = vec3.length(vec3.subtract(temp,maxCorner,minCorner)) / 100; // set global
            } // end if ellipsoid file loaded
        } // end if triangle file loaded
    } // end try 
    
    catch(e) {
        console.log(e);
    } // end catch
} // end load models

// setup the webGL shaders
function setupShaders() {
    
    // define vertex shader in essl using es6 template strings
    var vShaderCode = `
        attribute vec3 aVertexPosition;
        attribute vec3 aVertexNormal;
        attribute vec2 aVertexUV;

        uniform mat4 umMatrix;
        uniform mat4 upvmMatrix;

        varying vec3 vWorldPos;
        varying vec3 vVertexNormal;
        varying vec2 vUV;

        void main(void) {
            vec4 vWorldPos4 = umMatrix * vec4(aVertexPosition, 1.0);
            vWorldPos = vec3(vWorldPos4.x, vWorldPos4.y, vWorldPos4.z);
            
            gl_Position = upvmMatrix * vec4(aVertexPosition, 1.0);

            vec4 vWorldNormal4 = umMatrix * vec4(aVertexNormal, 0.0);
            vVertexNormal = normalize(vec3(
                vWorldNormal4.x,
                vWorldNormal4.y,
                vWorldNormal4.z
            ));

            vUV = vec2(1.0 - aVertexUV.x,aVertexUV.y);
        }
    `;
    
    // define fragment shader in essl using es6 template strings
    var fShaderCode = `
        precision mediump float;

         // Material properties
        uniform vec3 uAmbient;
        uniform vec3 uDiffuse;
        uniform vec3 uSpecular;
        uniform float uShininess;
        uniform float uAlpha;

        // Light properties
        uniform vec3 uLightAmbient;
        uniform vec3 uLightDiffuse;
        uniform vec3 uLightSpecular;
        uniform vec3 uLightPosition;
        uniform vec3 uEyePosition;

        uniform sampler2D uSampler;
        uniform sampler2D uLightMap;    
        uniform int uBlendMode;
        uniform bool uUseTexture;
        uniform bool uUseLightMap;

        varying vec3 vWorldPos;
        varying vec3 vVertexNormal;
        varying vec2 vUV;

        void main(void) {
            // Ambient term
            vec3 ambient = uAmbient * uLightAmbient;

            // Diffuse term
            vec3 normal = normalize(vVertexNormal);
            vec3 light = normalize(uLightPosition - vWorldPos);
            float lambert = max(0.0, dot(normal, light));
            vec3 diffuse = uDiffuse * uLightDiffuse * lambert;

            // Specular term
            vec3 eye = normalize(uEyePosition - vWorldPos);
            vec3 halfVec = normalize(light + eye);
            float highlight = pow(
                max(0.0, dot(normal, halfVec)),
                uShininess
            );
            vec3 specular = uSpecular * uLightSpecular * highlight;

            // Combine lighting
            vec3 colorOut = ambient + diffuse + specular;

            vec3 finalColor = colorOut;

            if (uUseTexture) {
                vec4 texColor = texture2D(uSampler, vUV);

                if (texColor.a < 0.1) {
                    discard;
                }

                if (uBlendMode == 0) {
                    // Replace: texture only
                    finalColor = texColor.rgb;
                }
                else {
                    // Modulate: texture multiplied by lighting
                    finalColor = colorOut * texColor.rgb;
                }

                if (uUseLightMap) {
                    vec3 lightMapColor = texture2D(uLightMap, vUV).rgb;
                    finalColor *= lightMapColor;
                }

                gl_FragColor = vec4(finalColor, texColor.a * uAlpha);
            }
            else {
                // No texture: use lighting only
                gl_FragColor = vec4(colorOut, uAlpha);
            }
        }
    `;
    
    try {
        var fShader = gl.createShader(gl.FRAGMENT_SHADER); // create frag shader
        gl.shaderSource(fShader,fShaderCode); // attach code to shader
        gl.compileShader(fShader); // compile the code for gpu execution

        var vShader = gl.createShader(gl.VERTEX_SHADER); // create vertex shader
        gl.shaderSource(vShader,vShaderCode); // attach code to shader
        gl.compileShader(vShader); // compile the code for gpu execution
            
        if (!gl.getShaderParameter(fShader, gl.COMPILE_STATUS)) { // bad frag shader compile
            throw "error during fragment shader compile: " + gl.getShaderInfoLog(fShader);  
            gl.deleteShader(fShader);
        } else if (!gl.getShaderParameter(vShader, gl.COMPILE_STATUS)) { // bad vertex shader compile
            throw "error during vertex shader compile: " + gl.getShaderInfoLog(vShader);  
            gl.deleteShader(vShader);
        } else { // no compile errors
            var shaderProgram = gl.createProgram(); // create the single shader program
            gl.attachShader(shaderProgram, fShader); // put frag shader in program
            gl.attachShader(shaderProgram, vShader); // put vertex shader in program
            gl.linkProgram(shaderProgram); // link program into gl context

            if (!gl.getProgramParameter(shaderProgram, gl.LINK_STATUS)) { // bad program link
                throw "error during shader program linking: " + gl.getProgramInfoLog(shaderProgram);
            } else { // no shader program link errors
                gl.useProgram(shaderProgram); // activate shader program (frag and vert)
                
                // locate and enable vertex attributes
                vPosAttribLoc = gl.getAttribLocation(shaderProgram, "aVertexPosition");
                gl.enableVertexAttribArray(vPosAttribLoc);
                vNormAttribLoc = gl.getAttribLocation(shaderProgram, "aVertexNormal"); // ptr to vertex normal attrib
                gl.enableVertexAttribArray(vNormAttribLoc); // connect attrib to array
                vUVAttribLoc = gl.getAttribLocation(shaderProgram, "aVertexUV");
                gl.enableVertexAttribArray(vUVAttribLoc);

                lightMapLoc = gl.getUniformLocation(shaderProgram, "uLightMap");
                useLightMapLoc = gl.getUniformLocation(shaderProgram, "uUseLightMap");

                mMatrixULoc = gl.getUniformLocation(shaderProgram, "umMatrix");
                pvmMatrixULoc = gl.getUniformLocation(shaderProgram, "upvmMatrix");
                samplerULoc = gl.getUniformLocation(shaderProgram, "uSampler");
                blendModeULoc = gl.getUniformLocation(shaderProgram, "uBlendMode");
                useTextureULoc = gl.getUniformLocation(shaderProgram, "uUseTexture");   
                gl.uniform1i(samplerULoc, 0);

                 // locate fragment uniforms
                eyePositionULoc = gl.getUniformLocation(shaderProgram, "uEyePosition"); // ptr to eye position
                var lightAmbientULoc = gl.getUniformLocation(shaderProgram, "uLightAmbient"); // ptr to light ambient
                var lightDiffuseULoc = gl.getUniformLocation(shaderProgram, "uLightDiffuse"); // ptr to light diffuse
                var lightSpecularULoc = gl.getUniformLocation(shaderProgram, "uLightSpecular"); // ptr to light specular
                var lightPositionULoc = gl.getUniformLocation(shaderProgram, "uLightPosition"); // ptr to light position
                ambientULoc = gl.getUniformLocation(shaderProgram, "uAmbient"); // ptr to ambient
                diffuseULoc = gl.getUniformLocation(shaderProgram, "uDiffuse"); // ptr to diffuse
                specularULoc = gl.getUniformLocation(shaderProgram, "uSpecular"); // ptr to specular
                shininessULoc = gl.getUniformLocation(shaderProgram, "uShininess"); // ptr to shininess
                alphaULoc = gl.getUniformLocation(shaderProgram, "uAlpha"); // ptr to shininess

                 // pass global constants into fragment uniforms
                gl.uniform3fv(eyePositionULoc,Eye); // pass in the eye's position
                gl.uniform3fv(lightAmbientULoc,lightAmbient); // pass in the light's ambient emission
                gl.uniform3fv(lightDiffuseULoc,lightDiffuse); // pass in the light's diffuse emission
                gl.uniform3fv(lightSpecularULoc,lightSpecular); // pass in the light's specular emission
                gl.uniform3fv(lightPositionULoc,lightPosition); // pass in the light's position
            } // end if no shader program link errors
        } // end if no compile errors
    } // end try 
    
    catch(e) {
        console.log(e);
    } // end catch
} // end setup shaders

// render the loaded model
function renderModels(timestamp) {
    regenerateMushrooms(timestamp);
    updateExplosions(timestamp);
    // Update each centipede independently.
    if (!gameOver) {
        for (var i = 0; i < centipedes.length; i++) {
            var centipede = centipedes[i];

            if (timestamp - centipede.lastStep >= centipede.stepDelay) {
                updateCentipede(centipede);
                centipede.lastStep = timestamp;
            }
        }
    }

    if (!gameOver) {
        updateBugBlaster(timestamp);
        updateBugBlasterShot(timestamp);
    }

    if (!gameOver) {
        updateSpider(timestamp);
        updateFlea(timestamp);
        updateScorpion(timestamp);
    }
    if (
        !gameOver &&
        currentLevel >= 2 &&
        !fleaActive &&
        countPlayerZoneMushrooms() < 5
    ) {
        spawnFlea();
    }
    if (
        !gameOver &&
        currentLevel >= 2 &&
        !scorpionActive
    ) {
        spawnScorpion();
    }
    // TEMPORARY
    if (
        !gameOver &&
        !spiderSpawnedThisLevel &&
        timestamp > 3000
    ) {
        spawnSpider();
    }

    if (!gameOver) {
    checkLevelComplete(timestamp);
}
    
    // construct the model transform matrix, based on model state
    function makeModelTransform(currModel) {
        var zAxis = vec3.create(), sumRotation = mat4.create(), temp = mat4.create(), negCtr = vec3.create();

        // move the model to the origin
        mat4.fromTranslation(mMatrix,vec3.negate(negCtr,currModel.center)); 
        
        // scale for highlighting if needed
        if (currModel.on)
            mat4.multiply(mMatrix,mat4.fromScaling(temp,vec3.fromValues(1.2,1.2,1.2)),mMatrix); // S(1.2) * T(-ctr)
        
        // rotate the model to current interactive orientation
        vec3.normalize(zAxis,vec3.cross(zAxis,currModel.xAxis,currModel.yAxis)); // get the new model z axis
        mat4.set(sumRotation, // get the composite rotation
            currModel.xAxis[0], currModel.yAxis[0], zAxis[0], 0,
            currModel.xAxis[1], currModel.yAxis[1], zAxis[1], 0,
            currModel.xAxis[2], currModel.yAxis[2], zAxis[2], 0,
            0, 0,  0, 1);
        mat4.multiply(mMatrix,sumRotation,mMatrix); // R(ax) * S(1.2) * T(-ctr)
        
        // translate back to model center
        mat4.multiply(mMatrix,mat4.fromTranslation(temp,currModel.center),mMatrix); // T(ctr) * R(ax) * S(1.2) * T(-ctr)

        // translate model to current interactive orientation
        mat4.multiply(mMatrix,mat4.fromTranslation(temp,currModel.translation),mMatrix); // T(pos)*T(ctr)*R(ax)*S(1.2)*T(-ctr)
        
    } // end make model transform
    
    // var hMatrix = mat4.create(); // handedness matrix
    var pMatrix = mat4.create(); // projection matrix
    var vMatrix = mat4.create(); // view matrix
    var mMatrix = mat4.create(); // model matrix
    var pvMatrix = mat4.create(); // hand * proj * view matrices
    var pvmMatrix = mat4.create(); // hand * proj * view * model matrices
    
    window.requestAnimationFrame(renderModels); // set up frame render callback
    
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); // clear frame/depth buffers
    
    // set up projection and view
    // mat4.fromScaling(hMatrix,vec3.fromValues(-1,1,1)); // create handedness matrix
    var canvas = document.getElementById("myWebGLCanvas");
    var aspect = canvas.width / canvas.height;

    mat4.perspective(
        pMatrix,
        55 * Math.PI / 180,
        aspect,
        0.1,
        150
    );
    mat4.lookAt(vMatrix,Eye,Center,Up); // create view matrix
    mat4.multiply(pvMatrix,pvMatrix,pMatrix); // projection
    mat4.multiply(pvMatrix,pvMatrix,vMatrix); // projection * view

    // render each triangle set
    function drawTriangleSet(whichTriSet) {
        currSet = inputTriangles[whichTriSet];

        // make model transform, add to view project
        makeModelTransform(currSet);
        mat4.multiply(pvmMatrix,pvMatrix,mMatrix); // project * view * model
        gl.uniformMatrix4fv(mMatrixULoc, false, mMatrix); // pass in the m matrix
        gl.uniformMatrix4fv(pvmMatrixULoc, false, pvmMatrix); // pass in the hpvm matrix
        
        gl.uniform3fv(ambientULoc, currSet.material.ambient);
        gl.uniform3fv(diffuseULoc, currSet.material.diffuse);
        gl.uniform3fv(specularULoc, currSet.material.specular);
        gl.uniform1f(shininessULoc, currSet.material.n);
        gl.uniform1f(alphaULoc, currSet.material.alpha ?? 1.0);
        gl.uniform3fv(eyePositionULoc, Eye);

        // Enable texture rendering
        gl.uniform1i(useTextureULoc, 1);

        // Set the current blending mode
        gl.uniform1i(blendModeULoc, blendMode);

        // Activate texture
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, textures[whichTriSet]);
        if (lightMapTexture != null && whichTriSet == 1) { // LIGHT MAP THINGY HERE ___--------------____________----------______________
            gl.activeTexture(gl.TEXTURE1);
            gl.bindTexture(gl.TEXTURE_2D, lightMapTexture);
            gl.uniform1i(lightMapLoc, 1);

            gl.uniform1i(useLightMapLoc, true);
        } else {
            gl.uniform1i(useLightMapLoc, false);
        }
        
        // vertex buffer: activate and feed into vertex shader
        gl.bindBuffer(gl.ARRAY_BUFFER,vertexBuffers[whichTriSet]); // activate
        gl.vertexAttribPointer(vPosAttribLoc,3,gl.FLOAT,false,0,0); // feed
        gl.bindBuffer(gl.ARRAY_BUFFER, normalBuffers[whichTriSet]);
        gl.vertexAttribPointer(vNormAttribLoc, 3, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, uvBuffers[whichTriSet]);
        gl.vertexAttribPointer(vUVAttribLoc,2,gl.FLOAT,false,0,0);

        // triangle buffer: activate and render
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,triangleBuffers[whichTriSet]); // activate
        gl.drawElements(gl.TRIANGLES,3*triSetSizes[whichTriSet],gl.UNSIGNED_SHORT,0); // render
    }
    function getTransparentTriangles() {
        var transparentTriangles = [];

        for (var setIndex of transparentSets) {
            var currSet = inputTriangles[setIndex];

            // Get the model transform
            makeModelTransform(currSet);

            // Combine view and model transformations
            var modelViewMatrix = mat4.create();
            mat4.multiply(modelViewMatrix, vMatrix, mMatrix);

            // Examine every triangle in this set
            for (var triIndex = 0;
                triIndex < currSet.triangles.length;
                triIndex++) {

                var triangle = currSet.triangles[triIndex];

                var averageDepth = 0;

                // Calculate the average view-space Z
                for (var j = 0; j < 3; j++) {
                    var vertex = currSet.vertices[triangle[j]];

                    var transformed = vec4.fromValues(
                        vertex[0],
                        vertex[1],
                        vertex[2],
                        1.0
                    );

                    vec4.transformMat4(
                        transformed,
                        transformed,
                        modelViewMatrix
                    );

                    averageDepth += transformed[2];
                }

                averageDepth /= 3;

                transparentTriangles.push({
                    setIndex: setIndex,
                    triIndex: triIndex,
                    depth: averageDepth
                });
            }
        }

        return transparentTriangles;
    }
    function sortTransparentTriangles(triangles) {
        triangles.sort(function(a, b) {
            return a.depth - b.depth;
        });

        return triangles;
    }
    function drawSortedTransparentTriangles(sortedTriangles) {
        var previousSet = -1;

        for (var tri of sortedTriangles) {
            var setIndex = tri.setIndex;

            // Only set up buffers/uniforms when changing sets
            if (setIndex !== previousSet) {
                currSet = inputTriangles[setIndex];

                makeModelTransform(currSet);
                mat4.multiply(pvmMatrix, pvMatrix, mMatrix);

                gl.uniformMatrix4fv(mMatrixULoc, false, mMatrix);
                gl.uniformMatrix4fv(pvmMatrixULoc, false, pvmMatrix);

                gl.uniform3fv(ambientULoc, currSet.material.ambient);
                gl.uniform3fv(diffuseULoc, currSet.material.diffuse);
                gl.uniform3fv(specularULoc, currSet.material.specular);
                gl.uniform1f(shininessULoc, currSet.material.n);

                gl.uniform3fv(eyePositionULoc, Eye);

                gl.uniform1i(useTextureULoc, 1);
                gl.uniform1i(blendModeULoc, blendMode);

                gl.activeTexture(gl.TEXTURE0);
                gl.bindTexture(gl.TEXTURE_2D, textures[setIndex]);

                if (lightMapTexture != null && setIndex == 1) {
                    gl.activeTexture(gl.TEXTURE1);
                    gl.bindTexture(gl.TEXTURE_2D, lightMapTexture);
                    gl.uniform1i(lightMapLoc, 1);
                    gl.uniform1i(useLightMapLoc, true);
                } else {
                    gl.uniform1i(useLightMapLoc, false);
                }

                gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffers[setIndex]);
                gl.vertexAttribPointer(vPosAttribLoc, 3, gl.FLOAT, false, 0, 0);

                gl.bindBuffer(gl.ARRAY_BUFFER, normalBuffers[setIndex]);
                gl.vertexAttribPointer(vNormAttribLoc, 3, gl.FLOAT, false, 0, 0);

                gl.bindBuffer(gl.ARRAY_BUFFER, uvBuffers[setIndex]);
                gl.vertexAttribPointer(vUVAttribLoc, 2, gl.FLOAT, false, 0, 0);

                gl.bindBuffer(
                    gl.ELEMENT_ARRAY_BUFFER,
                    triangleBuffers[setIndex]
                );

                previousSet = setIndex;
            }

            // Draw only this triangle
            gl.drawElements(
                gl.TRIANGLES,
                3,
                gl.UNSIGNED_SHORT,
                tri.triIndex * 3 * Uint16Array.BYTES_PER_ELEMENT
            );
        }
    }
    if (SHOW_ORIGINAL_TRIANGLE_MODELS) {
        var opaqueSets = [];
        var transparentSets = [];
        for (var i = 0; i < numTriangleSets; i++) {
            var alpha = inputTriangles[i].material.alpha ?? 1.0;

            if (alpha >= 1.0) {
                opaqueSets.push(i);
            }
            else {
                transparentSets.push(i);
            }
        }

        gl.depthMask(true);
        for (var i = 0; i < opaqueSets.length; i++) {
            drawTriangleSet(opaqueSets[i]);
        }
        gl.depthMask(false);
        if (sortTransparency) {
            var triangles = getTransparentTriangles();
            triangles = sortTransparentTriangles(triangles);

            drawSortedTransparentTriangles(triangles);
        }
        else {
            for (var i = 0; i < transparentSets.length; i++) {
                drawTriangleSet(transparentSets[i]);
            }
        }
        // Restore depth writing
        gl.depthMask(true);
    }

    // Render all procedural ellipsoids.
    gl.disableVertexAttribArray(vUVAttribLoc);
    gl.vertexAttrib2f(vUVAttribLoc, 0, 0);

    for (var whichEllipsoid = 0; whichEllipsoid < numEllipsoids; whichEllipsoid++) {
        ellipsoid = inputEllipsoids[whichEllipsoid];

        makeModelTransform(ellipsoid);

        mat4.multiply(pvmMatrix, pvMatrix, mMatrix);

        gl.uniformMatrix4fv(mMatrixULoc, false, mMatrix);
        gl.uniformMatrix4fv(pvmMatrixULoc, false, pvmMatrix);

        gl.uniform3fv(ambientULoc, ellipsoid.ambient);
        gl.uniform3fv(diffuseULoc, ellipsoid.diffuse);
        gl.uniform3fv(specularULoc, ellipsoid.specular);

        gl.uniform1f(shininessULoc, ellipsoid.n);
        gl.uniform1f(alphaULoc, 1.0);

        gl.uniform3fv(eyePositionULoc, Eye);

        gl.uniform1i(useTextureULoc, 0);
        gl.uniform1i(useLightMapLoc, false);

        var bufferIndex = numTriangleSets + whichEllipsoid;

        gl.bindBuffer(gl.ARRAY_BUFFER, vertexBuffers[bufferIndex]);
        gl.vertexAttribPointer(vPosAttribLoc, 3, gl.FLOAT, false, 0, 0);

        gl.bindBuffer(gl.ARRAY_BUFFER, normalBuffers[bufferIndex]);
        gl.vertexAttribPointer(vNormAttribLoc, 3, gl.FLOAT, false, 0, 0);

        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, triangleBuffers[bufferIndex]);
        gl.drawElements(gl.TRIANGLES, triSetSizes[bufferIndex], gl.UNSIGNED_SHORT, 0);
    }

    gl.enableVertexAttribArray(vUVAttribLoc);
} // end render model


/* MAIN -- HERE is where execution begins after window load */

function main() {
  
  setupWebGL(); // set up the webGL environment
  loadModels(); // load in the models from tri file
  setupShaders(); // setup the webGL shaders
  renderModels(); // draw the triangles using webGL
  
} // end main
