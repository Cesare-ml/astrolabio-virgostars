### === Directory Structure === ###
DIR_Config   = ./lib/Config
DIR_EPD      = ./lib/e-Paper
DIR_FONTS    = ./lib/Fonts
DIR_GUI      = ./lib/GUI
DIR_SRC      = ./src
DIR_BIN      = ./bin

### === File Sources (libs) === ###
OBJ_C_LIB = $(wildcard $(DIR_Config)/*.c $(DIR_EPD)/*.c $(DIR_FONTS)/*.c $(DIR_GUI)/*.c)
OBJ_O_LIB = $(patsubst %.c,$(DIR_BIN)/%.o,$(notdir $(OBJ_C_LIB)))

### === Main sources / targets === ###
TARGETS   = epd6 epd7_8
SRC_epd6  = $(DIR_SRC)/epd6.c
SRC_epd7_8 = $(DIR_SRC)/epd7_8.c

OBJ_O_MAIN = $(DIR_BIN)/epd6.o $(DIR_BIN)/epd7_8.o

### === Compiler Settings === ###
CC = gcc
CFLAGS = -g -O2 -Wall -std=gnu99 -D USE_DEBUG
LIB_USE = -lm -lrt -lpthread

### === Select Hardware Library === ###
# Choose between: BCM / LGPIO / GPIOD
LIB = LGPIO

ifeq ($(LIB), BCM)
    LIB_USE += -lbcm2835
    EXCLUDE = RPI_gpiod.o dev_hardware_SPI.o
else ifeq ($(LIB), LGPIO)
    LIB_USE += -llgpio -lm
    EXCLUDE = RPI_gpiod.o dev_hardware_SPI.o
else ifeq ($(LIB), GPIOD)
    LIB_USE += -lgpiod -lm
    EXCLUDE =
endif

OBJ_O_LIB := $(filter-out $(addprefix $(DIR_BIN)/,$(EXCLUDE)),$(OBJ_O_LIB))

### === Build Directories === ###
$(shell mkdir -p $(DIR_BIN))

### === Default target === ###
all: $(TARGETS)

### === Link rules (one exe per main) === ###
epd6: $(OBJ_O_LIB) $(DIR_BIN)/epd6.o
	$(CC) $(CFLAGS) -D $(LIB) $^ -o $@ $(LIB_USE)
	@echo "✅ Build complete: $@"

epd7_8: $(OBJ_O_LIB) $(DIR_BIN)/epd7_8.o
	$(CC) $(CFLAGS) -D $(LIB) $^ -o $@ $(LIB_USE)
	@echo "✅ Build complete: $@"

### === Compile main files === ###
$(DIR_BIN)/epd6.o: $(SRC_epd6)
	$(CC) $(CFLAGS) -D $(LIB) -c $< -o $@

$(DIR_BIN)/epd7_8.o: $(SRC_epd7_8)
	$(CC) $(CFLAGS) -D $(LIB) -c $< -o $@

### === Compile lib objects (pattern rules) === ###
$(DIR_BIN)/%.o: $(DIR_Config)/%.c
	$(CC) $(CFLAGS) -D $(LIB) -c $< -o $@

$(DIR_BIN)/%.o: $(DIR_EPD)/%.c
	$(CC) $(CFLAGS) -D $(LIB) -c $< -o $@

$(DIR_BIN)/%.o: $(DIR_FONTS)/%.c
	$(CC) $(CFLAGS) -D $(LIB) -c $< -o $@

$(DIR_BIN)/%.o: $(DIR_GUI)/%.c
	$(CC) $(CFLAGS) -D $(LIB) -c $< -o $@

clean:
	rm -rf $(DIR_BIN)/*.o $(TARGETS)
	@echo "🧹 Clean done."