#!/bin/bash
# git clone git@github.com:IzK-ArcOS/v7.git tmp

# for where the projects are stored. usually in the same folder

WORKING_DIR="/home/nova/Documents/Projects/ArcOS/ArcOS-Native"

V7DIR="$WORKING_DIR/v7"
CURRENT_DIR="$WORKING_DIR/v7-Electron"

# cp -r $V7DIR $CURRENT_DIR/tmp

git clone https://github.com/Izk-ArcOS/v7.git $CURRENT_DIR/tmp

if [ -d "$CURRENT_DIR/tmp" ]; then
    # pushd $CURRENT_DIR/tmp
    # yarn install
    # yarn run build
    # popd

    rm -rf $CURRENT_DIR/src/renderer/src
    rm -f $CURRENT_DIR/src/renderer/index.html
    rm -rf $CURRENT_DIR/src/renderer/public

    mv $CURRENT_DIR/tmp/src $CURRENT_DIR/src/renderer
    mv $CURRENT_DIR/tmp/index.html $CURRENT_DIR/src/renderer
    mv $CURRENT_DIR/tmp/public $CURRENT_DIR/src/renderer/
    if [ ! -e "$CURRENT_DIR/.env" ]; then
        mv $CURRENT_DIR/tmp/.env $CURRENT_DIR/.env
    fi

    rm -rf $CURRENT_DIR/tmp
else
    echo failed to gather v7 files

    if [ -d "$CURRENT_DIR/tmp" ]; then
        rm -rf $CURRENT_DIR/tmp
    fi
fi