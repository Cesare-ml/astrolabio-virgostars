#include "../lib/Config/DEV_Config.h"
#include "../lib/e-Paper/EPD_IT8951.h"
#include "../lib/GUI/GUI_Paint.h"
#include "../lib/GUI/GUI_BMPfile.h"

#include <stdlib.h>
#include <signal.h>
#include <string.h>
#include <math.h>
#include <unistd.h>
#include <time.h>

#define SCREEN_WIDTH  1448
#define SCREEN_HEIGHT 1072

// ------------------------------
// Timing helper
// ------------------------------
static inline double now_ms() {
    struct timespec ts;
    clock_gettime(CLOCK_MONOTONIC, &ts);
    return (double)ts.tv_sec*1000.0 + (double)ts.tv_nsec/1000000.0;
}

#define T_START(name) double _start_##name = now_ms()
#define T_END(name)   printf("[TIME] %s: %.2f ms\n", #name, now_ms() - _start_##name)


// ------------------------------
IT8951_Dev_Info Dev_Info;
UDOUBLE Init_Target_Memory_Addr;
UWORD VCOM;
int epd_mode = 0;
UBYTE *ImageBuffer = NULL;


void Handler(int signo) {
    printf("\r\n[EXIT] Cleaning up...\r\n");

    if (ImageBuffer) {
        free(ImageBuffer);
        ImageBuffer = NULL;
    }

    if (Dev_Info.Panel_W != 0) {
        EPD_IT8951_Sleep();
    }

    DEV_Module_Exit();
    exit(0);
}



int main(int argc, char *argv[])
{
    if (argc < 4) {
        printf("Usage:\n");
        printf("  sudo ./epd6 <VCOM> <mode> clear\n");
        printf("  sudo ./epd6 <VCOM> <mode> display <image_path> <full|half>\n");
        return -1;
    }

    signal(SIGINT, Handler);

    // ------------------------------
    // Timing: DEV init
    // ------------------------------
    T_START(DEV_Module_Init);
    if (DEV_Module_Init() != 0) {
        printf("[ERR] DEV_Module_Init failed!\n");
        return -1;
    }
    T_END(DEV_Module_Init);


    // Read params
    double temp;
    sscanf(argv[1], "%lf", &temp);
    VCOM = (UWORD)(fabs(temp) * 1000);
    sscanf(argv[2], "%d", &epd_mode);
    char *command = argv[3];

    printf("[INFO] VCOM=%d mV  Mode=%d  Command=%s\n", VCOM, epd_mode, command);


    // ------------------------------
    // Timing: EPD init (COLLO DI BOTTIGLIA PROBABILE)
    // ------------------------------
    T_START(EPD_IT8951_Init);
    Dev_Info = EPD_IT8951_Init(VCOM);
    T_END(EPD_IT8951_Init);

    // ------------------------------
    // Safe init with retry
    // ------------------------------
    int retries = 5;
    while ((Dev_Info.Panel_W == 0 || Dev_Info.Panel_H == 0) && retries-- > 0) {
        printf("[WARN] EPD Init failed (W,H) = (%d,%d). Retrying...\n",
            Dev_Info.Panel_W, Dev_Info.Panel_H);

        DEV_Delay_ms(500);   // lascia un poco di tempo per alimentazione e reset interno

        Dev_Info = EPD_IT8951_Init(VCOM);
    }

    if (Dev_Info.Panel_W == 0 || Dev_Info.Panel_H == 0) {
        printf("[ERROR] EPD init FAILED after retries. Aborting.\n");
        DEV_Module_Exit();
        return -1;
    }

    printf("[INFO] EPD init OK (%d x %d)\n",
        Dev_Info.Panel_W, Dev_Info.Panel_H);


    Init_Target_Memory_Addr =
        Dev_Info.Memory_Addr_L | (Dev_Info.Memory_Addr_H << 16);

    int A2_Mode = 6;


    // ----------------------------------------------------------------------
    // CLEAR COMMAND
    // ----------------------------------------------------------------------
    if (strcmp(command, "clear") == 0) {

        printf("[ACTION] CLEAR screen\n");

        T_START(Clear_Refresh);
        EPD_IT8951_Clear_Refresh(Dev_Info, Init_Target_Memory_Addr, INIT_Mode);
        T_END(Clear_Refresh);

        T_START(Sleep);
        EPD_IT8951_Sleep();
        T_END(Sleep);

        DEV_Module_Exit();
        return 0;
    }


    // ----------------------------------------------------------------------
    // DISPLAY COMMAND
    // ----------------------------------------------------------------------
    if (strcmp(command, "display") == 0) {

        if (argc < 6) {
            printf("[ERR] Missing args\n");
            return -1;
        }

        char *image_path = argv[4];
        bool half_refresh = strcmp(argv[5], "half") == 0;

        if (access(image_path, F_OK) != 0) {
            printf("[ERR] File not found\n");
            return -1;
        }

        printf("[ACTION] Load BMP: %s\n", image_path);


        // allocate buffer
        UDOUBLE Imagesize = ((SCREEN_WIDTH + 1) / 2) * SCREEN_HEIGHT;

        T_START(malloc);
        ImageBuffer = (UBYTE*)malloc(Imagesize);
        T_END(malloc);

        if (!ImageBuffer) {
            printf("[ERR] malloc failed\n");
            return -1;
        }


        T_START(memset);
        memset(ImageBuffer, 0xFF, Imagesize);
        T_END(memset);


        // paint init
        T_START(Paint_NewImage);
        Paint_NewImage(ImageBuffer, SCREEN_WIDTH, SCREEN_HEIGHT, 0, WHITE);
        Paint_SelectImage(ImageBuffer);
        Paint_SetBitsPerPixel(4);
        Paint_Clear(WHITE);
        T_END(Paint_NewImage);


        // ------------------------------
        // Load BMP
        // ------------------------------
        T_START(GUI_ReadBmp);
        GUI_ReadBmp(image_path, 0, 0);
        T_END(GUI_ReadBmp);


        // ------------------------------
        // Refresh
        // ------------------------------
        if (half_refresh) {

            printf("[ACTION] REFRESH A2\n");
            T_START(A2_Refresh);

            EPD_IT8951_1bp_Refresh(
                ImageBuffer,
                0,0,
                SCREEN_WIDTH, SCREEN_HEIGHT,
                A2_Mode,
                Init_Target_Memory_Addr,
                false
            );

            T_END(A2_Refresh);

        } else {

            printf("[ACTION] REFRESH GC16\n");
            T_START(GC16_Refresh);

            EPD_IT8951_4bp_Refresh(
                ImageBuffer,
                0,0,
                SCREEN_WIDTH, SCREEN_HEIGHT,
                false,
                Init_Target_Memory_Addr,
                false
            );

            T_END(GC16_Refresh);
        }


        // cleanup
        free(ImageBuffer);
        ImageBuffer = NULL;

        T_START(Sleep);
        EPD_IT8951_Sleep();
        T_END(Sleep);

        DEV_Module_Exit();
        return 0;
    }


    // Unknown
    printf("[ERR] Unknown command\n");
    return -1;
}
